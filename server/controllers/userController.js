import mongoose from 'mongoose'
import User from "../models/user.js"
import { isValidObjectId } from "../utils/validateId.js"
import Socs from '../services/socketService.js'
import { removeFriend, respondToRequest, sendRequest, withdrawRequest } from '../services/friendService.js'
import { blockUser, listBlocked, unblockUser } from '../services/blockService.js'
import { toSelf } from '../modules/iam/index.js'
//import cloudinary from '../services/cloudinary.js'
import { v2 as cloudinary } from 'cloudinary'

const { ObjectId } = mongoose.Types;

const userController = {
    fetchMe: async (req, res) => {
        return res.status(200).json({ user: toSelf(req.user) });
    },
    fetchMeDetail: async (req, res) => {
        try {
            const user = await User.findById({ _id: req.user._id })
                .select("_id username email avatar frame bio role friends createdAt socialLinks")
                .populate("friends", "_id username avatar frame");

            if (!user) { return res.status(404).json({ message: "Người dùng không tồn tại" }) };

            return res.status(200).json({ user });
        } catch (err) {
            console.error('[user]', err.message);
            return res.status(500).json({ message: "Không tải được thông tin" });
        }
    },
    fetchAnotherUser: async (req, res) => {
        try {
            const id = req.params.id;

            if (!id || !isValidObjectId(id)) { return res.status(400).json({ message: "Mã người dùng không hợp lệ" }) };

            const user = await User.findOne({ _id: new ObjectId(id), blackList: { $ne: req.user._id } })
                .select("_id username email avatar frame bio role friendRequests createdAt socialLinks");

            if (!user) { return res.status(404).json({ message: "Người dùng không tồn tại" }) }

            const email = user.email ? user.email.slice(0, 3).padEnd(10, "*") : null

            // Chỉ cho biết lời mời của chính người xem, không lộ ai khác đã gửi lời mời.
            const friendRequests = user.friendRequests.filter(({ from }) => from.equals(req.user._id))

            return res.status(200).json({ user: { ...user.toObject(), email, friendRequests } })
        } catch (err) {
            console.error('[user]', err.message);
            return res.status(500).json({ message: "Không tải được thông tin" });
        }
    },
    sendFriendRequest: async (req, res) => {
        const other = await sendRequest(req.user, req.params.userId);
        res.json({ message: "Đã gửi lời mời kết bạn", userReceiveRequest: other._id });
    },
    handleFriendRequest: async (req, res) => {
        const { id, response } = req.body;
        res.json(await respondToRequest(req.user, id, response));
    },
    withdrawFriendRequest: async (req, res) => {
        await withdrawRequest(req.user, req.body.another);
        res.json({ message: "Đã thu hồi lời mời" });
    },
    unfriend: async (req, res) => {
        await removeFriend(req.user, req.body.another);
        res.json({ message: "Đã hủy kết bạn" });
    },
    block: async (req, res) => {
        await blockUser(req.user, req.body.userId);
        res.json({ message: "Đã chặn người này" });
    },
    unblock: async (req, res) => {
        await unblockUser(req.user, req.body.userId);
        res.json({ message: "Đã bỏ chặn" });
    },
    fetchBlocked: async (req, res) => {
        res.json({ users: await listBlocked(req.user) });
    },
    uploadAvatar: async (req, res) => {
        try {
            if (!req.file) return res.status(400).json({ message: "Chưa chọn ảnh" })

            const file = req.file;
            const { userId } = req.body;
            if (!userId || !isValidObjectId(userId)) return res.status(400).json({ message: "Mã người dùng không hợp lệ" });

            const user = await User.findOne({ _id: new ObjectId(userId) });
            if (!user) { return res.status(404).json({ message: "Người dùng không tồn tại" }) };

            const imageURI = `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;

            cloudinary.config({
                cloud_name: process.env.CLOUDINARY_NAME,
                api_key: process.env.CLOUDINARY_API_KEY,
                api_secret: process.env.CLOUDINARY_API_SECRET
            });
            const timestamp = Math.round((new Date).getTime() / 1000);
            const upload_preset = "TWG_media";

            let params_to_sign = {
                timestamp,
                upload_preset,
            };

            if (user?.publicId && user?.publicId?.length !== 0) {
                params_to_sign.public_id = user.publicId;
                params_to_sign.overwrite = true;
            }

            const signature = cloudinary.utils.api_sign_request(params_to_sign, process.env.CLOUDINARY_API_SECRET);

            const uploadOptions = {
                ...params_to_sign,
                api_key: process.env.CLOUDINARY_API_KEY,
                signature,
            };

            const uploadResult = await cloudinary.uploader.upload(imageURI, uploadOptions);

            user.avatar = uploadResult.secure_url;
            user.publicId = uploadResult.public_id;
            await user.save();
            Socs.emitToUser(userId.toString(), "upload:avatar", { url: uploadResult.secure_url });

            return res.status(200).json({ message: "Đã cập nhật ảnh đại diện" })

        } catch (err) {
            console.error('[user]', err.message);
            return res.status(500).json({ message: "Không tải được ảnh lên" })
        }
    },
    updateProfile: async (req, res) => {
        try {
            // Đã được làm sạch bởi updateProfileSchema ở router
            const { id, username, bio, socialLinks } = req.body;

            const update = await User.findOneAndUpdate({ _id: new ObjectId(id) }, {
                // Đổi email phải qua /api/auth/email/change để xác minh
                $set: {
                    username, bio, socialLinks
                }
            }, { new: true, runValidators: true });

            if (!update) return res.status(404).json({ message: "Người dùng không tồn tại" });

            return res.status(200).json({
                username: update.username,
                email: update.email,
                bio: update.bio,
                socialLinks: update.socialLinks
            })
        } catch (err) {
            console.error('[user]', err.message);
            return res.status(500).json({ message: "Không cập nhật được hồ sơ" })
        }
    }
}

export default userController