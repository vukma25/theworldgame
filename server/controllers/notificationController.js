import mongoose from "mongoose";
import Notification from "../models/notification.js";
import Socs from "../services/socketService.js";
import { isValidObjectId } from "../utils/validateId.js";

const { ObjectId } = mongoose.Types;

// Thông báo cũ lưu sẵn câu tiếng Anh trong database
const OLD_RESPONSE = /^(.*) (accepted|rejected) your friend request/;
const translated = (content = '') => {
    const [, name, answer] = content.match(OLD_RESPONSE) ?? [];
    if (!name) return content;
    return `${name} ${answer === 'accepted' ? 'đã chấp nhận' : 'đã từ chối'} lời mời kết bạn`;
};

function modifyNotifications(notifications) {
    return notifications.map(no => {
        const { type, _id, unread } = no;
        const content = translated(no.content);
        if (type === "system") return { title: "Thông báo từ quản trị viên", content, reveal: { id: _id, content, type, unread } };
        const { username, avatar, frame, _id: id } = no.fromUser;
        if (type === "friend") {
            return {
                title: "Lời mời kết bạn",
                content: `${username} muốn kết bạn với bạn`,
                reveal: {
                    id: _id,
                    user: id,
                    type,
                    unread,
                    username,
                    avatar,
                    frame
                }
            };
        } else {
            return {
                title: "Phản hồi lời mời kết bạn",
                content,
                reveal: {
                    id: _id,
                    content,
                    type,
                    unread,
                }
            };
        }
    })
}

export const notificationController = {
    deleteNotification: async (req, res) => {
        const { notificationId, id } = req.body;

        try {
            if (!notificationId || !id) {
                return res.status(400).send({ message: "Thiếu mã" });
            }
            if (!isValidObjectId(notificationId) || !isValidObjectId(id)) {
                return res.status(400).send({ message: "Mã không hợp lệ" });
            }

            const notification = await Notification.findOneAndDelete({ _id: new ObjectId(notificationId), userId: new ObjectId(id) });
            if (!notification) {
                return res.status(404).send({ message: "Thông báo không còn tồn tại" });
            }

            Socs.emitToUser(id, "notification:delete", {notificationId});

            return res.status(200).send({message: "Đã xóa thông báo"})
        } catch (err) {
            console.error('[notification]', err.message);
            return res.status(500).send({message: "Dịch vụ đang bận hoặc đang bảo trì, vui lòng thử lại sau"});
        }
    },

    readNotification: async (req, res) => {
        const { notificationId, id } = req.body;

        try {
            if (!notificationId || !id) {
                return res.status(400).send({ message: "Thiếu mã" });
            }
            if (!isValidObjectId(notificationId) || !isValidObjectId(id)) {
                return res.status(400).send({ message: "Mã không hợp lệ" });
            }

            const notification = await Notification.findOneAndUpdate(
                { _id: new ObjectId(notificationId), userId: new ObjectId(id) },
                { unread: false }
            );
            if (!notification) {
                return res.status(404).send({ message: "Thông báo không còn tồn tại" });
            }

            Socs.emitToUser(id.toString(), "notification:read", {notificationId});

            return res.status(200).send({ message: "Đã đọc thông báo" })
        } catch (err) {
            console.error('[notification]', err.message);
            return res.status(500).send({ message: "Dịch vụ đang bận hoặc đang bảo trì, vui lòng thử lại sau" });
        }
    },

    getAllNotification: async (req, res) => {
        const { id } = req.body;

        try {
            if (!id) {
                return res.status(400).send({message: "Thiếu mã"});
            }
            if (!isValidObjectId(id)) {
                return res.status(400).send({message: "Mã không hợp lệ"});
            }

            const notifications = await Notification
                .find({userId: new ObjectId(id)})
                .sort({ createdAt: -1 })
                .limit(100)
                .populate("fromUser", "username avatar frame _id")
                .lean();

            if (!notifications) {
                return res.status(404).send({message: "Không có thông báo nào"})
            }

            const finalRes = modifyNotifications(notifications.filter(({ fromUser, type }) => fromUser || type === 'system'));

            return res.status(200).send({ notifications: finalRes });
        } catch (err) {
            console.error('[notification]', err.message);
            return res.status(500).send({message: "Dịch vụ đang bận hoặc đang bảo trì, vui lòng thử lại sau"});
        }
    }
}