import mongoose from "mongoose";
import Conversation from "../models/conversation.js";
import User from "../models/user.js"
import { isValidObjectId } from "../utils/validateId.js";
import { ensurePrivateConversation, listConversations } from "../services/chatService.js";
import { areFriends } from "../services/friendService.js";
import { AppError } from "../shared/errors.js";

const { ObjectId } = mongoose.Types;

export const conversationController = {
    // chỉ dành cho admin
    createPublicConversation: async (req, res) => {
        const { name, avatar } = req.body;
        const { role } = req.user;

        try {
            if (role !== 'admin') {
                return res.status(403).json({ message: "Bạn không có quyền làm việc này" });
            }

            if (!name) {
                return res.status(400).json({ message: "Thiếu tên cuộc trò chuyện" });
            }

            const users = await User.find({}).select('_id');
            const unread = [];

            const members = users.map(user => {
                unread.push({
                    user: user._id,
                    count: 0
                });
                return user._id;
            });

            const newConversation = new Conversation({
                name,
                avatar,
                members,
                unread,
                type: 'public'
            });

            await newConversation.save();
            return res.status(201).json({
                message: "Đã tạo kênh công khai",
                conversationId: newConversation._id
            });

        } catch (err) {
            console.error('[conversation]', err.message);
            return res.status(500).json({ message: "Dịch vụ đang bận hoặc đang bảo trì, vui lòng thử lại sau" });
        }
    },

    censorMember: async (req, res) => {
        const { conversationId, userId, status } = req.body;
        const { role } = req.user;

        try {
            if (role !== 'admin') {
                return res.status(403).json({ message: "Bạn không có quyền làm việc này" });
            }

            if (!isValidObjectId(conversationId) || !isValidObjectId(userId)) {
                return res.status(400).json({ message: "Mã không hợp lệ" });
            }

            const conversation = await Conversation.findById(conversationId);
            if (!conversation) {
                return res.status(404).json({ message: "Không tìm thấy cuộc trò chuyện" });
            }

            if (status === 'accepted' || status === 'rejected') {
                const id = new ObjectId(userId);

                conversation.requestJoin = conversation.requestJoin.filter(({ from }) => {
                    return !from.equals(id);
                });

                if (status === 'accepted') {
                    // Check if member already exists
                    const isMemberExists = conversation.members.some(mem =>
                        mem.equals(id)
                    );
                    if (!isMemberExists) {
                        conversation.members.push(id);
                    }
                }

                await conversation.save();
                return res.json({
                    message: `Đã xử lý yêu cầu tham gia`,
                    status
                });
            }

            return res.status(400).json({ message: "Trạng thái không hợp lệ" });
        } catch (err) {
            console.error('[conversation]', err.message);
            return res.status(500).json({ message: "Dịch vụ đang bận hoặc đang bảo trì, vui lòng thử lại sau" });
        }
    },

    updatePinnedMessage: async (req, res) => {
        const { messageId, conversationId } = req.body;

        try {
            if (!isValidObjectId(conversationId) || !isValidObjectId(messageId)) {
                return res.status(400).json({ message: "Mã không hợp lệ" });
            }

            const conversation = await Conversation.findById(conversationId);
            if (!conversation) {
                return res.status(404).json({ message: "Không tìm thấy cuộc trò chuyện" });
            }

            await Conversation.findByIdAndUpdate(
                conversationId,
                { $set: { pinnedMessage: new ObjectId(messageId) } }
            );

            return res.json({ message: "Đã cập nhật tin ghim" });
        } catch (err) {
            console.error('[conversation]', err.message);
            return res.status(500).json({ message: "Dịch vụ đang bận hoặc đang bảo trì, vui lòng thử lại sau" });
        }
    },

    updateLastMessage: async (req, res) => {
        const { messageId, conversationId } = req.body;

        try {
            if (!isValidObjectId(conversationId) || !isValidObjectId(messageId)) {
                return res.status(400).json({ message: "Mã không hợp lệ" });
            }

            const conversation = await Conversation.findById(conversationId);
            if (!conversation) {
                return res.status(404).json({ message: "Không tìm thấy cuộc trò chuyện" });
            }

            await Conversation.findByIdAndUpdate(
                conversationId,
                { $set: { lastMessage: new ObjectId(messageId) } }
            );

            return res.json({ message: "Đã cập nhật tin cuối" });
        } catch (err) {
            console.error('[conversation]', err.message);
            return res.status(500).json({ message: "Dịch vụ đang bận hoặc đang bảo trì, vui lòng thử lại sau" });
        }
    },

    addMember: async (req, res) => {
        const { userId } = req.body;
        const session = await mongoose.startSession();

        try {
            session.startTransaction();

            if (!isValidObjectId(userId)) {
                return res.status(400).json({ message: "Mã người dùng không hợp lệ" });
            }

            await Conversation.updateMany(
                { type: 'public' },
                { $addToSet: { members: new ObjectId(userId) } },
                { session }
            );

            await session.commitTransaction();
            return res.json({ message: "Đã thêm vào mọi kênh công khai" });

        } catch (err) {
            await session.abortTransaction();
            console.error('[conversation]', err.message);
            return res.status(500).json({ message: "Dịch vụ đang bận hoặc đang bảo trì, vui lòng thử lại sau" });
        } finally {
            session.endSession();
        }
    },

    /** Mở lại chat riêng với một người bạn, tạo mới nếu chưa có. */
    openPrivateConversation: async (req, res) => {
        const { userId } = req.body;
        if (!await areFriends(req.user._id, [userId])) {
            throw new AppError(403, 'NOT_FRIENDS', 'Hãy kết bạn trước khi nhắn tin');
        }
        const { id } = await ensurePrivateConversation(req.user._id, userId);
        const [conversation] = await listConversations(req.user._id, { _id: id });
        res.json({ conversation });
    },

    getAllConversation: async (req, res) => {
        res.json({ conversations: await listConversations(req.user._id) });
    },
}
