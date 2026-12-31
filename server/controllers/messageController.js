import Conversation from '../models/conversation.js';
import Message from '../models/message.js';
import {
    assertId, listMessages, markRead, postMessage, previewInBackground, removeMessage, requireMember,
} from '../services/chatService.js';
import mediaService, { inBackground, mediaKind } from '../services/mediaService.js';
import Socs from '../services/socketService.js';
import { clientId as clientIdSchema, pageSchema } from '../shared/chatSchema.js';
import { AppError } from '../shared/errors.js';

/** Lấy tin nhắn và bảo đảm nó thuộc đúng cuộc trò chuyện được khai báo. */
const requireMessage = async (messageId, conversationId) => {
    const message = await Message.findById(messageId);
    if (!message?.conversationId.equals(conversationId)) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy tin nhắn');
    return message;
};

const setPinned = (pinned) => async (req, res) => {
    const { messageId, conversationId } = req.body;
    await requireMember(conversationId, req.user._id);
    const message = await requireMessage(messageId, conversationId);
    if (message.contentType === 'system') throw new AppError(400, 'VALIDATION', 'Không ghim được thông báo của nhóm');

    await Conversation.updateOne(
        { _id: conversationId },
        { [pinned ? '$addToSet' : '$pull']: { pinnedMessage: message._id } },
    );
    message.pinned = pinned;
    await message.save();
    await message.populate('sender', '_id username avatar frame');
    Socs.emitToRoom(conversationId, pinned ? 'message:pin' : 'message:un:pin', {
        conversationId, messageId, ...(pinned && { message }),
    });
    res.json({ message: pinned ? 'Đã ghim' : 'Đã bỏ ghim' });
};

export const messageController = {
    sendMessage: async (req, res) => {
        const { conversationId, content, clientId } = req.body;
        await requireMember(conversationId, req.user._id);
        res.json({ message: await postMessage(conversationId, req.user._id, { content, clientId, contentType: 'text' }) });
    },

    /** Chạy trước multer: người ngoài bị từ chối trước khi server nhận file. */
    requireConversation: (type) => async (req, res, next) => {
        req.conversation = await requireMember(req.params.id, req.user._id, type);
        next();
    },

    sendMedia: async (req, res) => {
        if (!req.file) throw new AppError(400, 'VALIDATION', 'Chưa chọn file');
        const parsed = clientIdSchema.safeParse(req.body?.clientId);
        if (!parsed.success) throw new AppError(400, 'VALIDATION', parsed.error.issues[0].message);
        const uploaded = await mediaService.uploadMessageMedia(req.file, req.conversation._id);
        try {
            const message = await postMessage(req.conversation._id, req.user._id, { ...uploaded, clientId: parsed.data });
            // Gửi lại sau khi mất mạng: tin cũ đã có file riêng, bỏ file vừa tải thừa.
            if (message.content !== uploaded.content) {
                inBackground(mediaService.destroy(uploaded.publicId, uploaded.contentType), 'Không xóa được file thừa');
            }
            res.json({ message });
        } catch (error) {
            inBackground(mediaService.destroy(uploaded.publicId, mediaKind(req.file.mimetype)), 'Không xóa được file thừa');
            throw error;
        }
    },

    editMessage: async (req, res) => {
        const { conversationId, messageId, newContent } = req.body;
        const message = await requireMessage(messageId, conversationId);
        await requireMember(conversationId, req.user._id);
        if (!message.sender.equals(req.user._id)) throw new AppError(403, 'FORBIDDEN', 'Bạn chỉ sửa được tin nhắn của mình');
        if (['image', 'video', 'system'].includes(message.contentType)) {
            throw new AppError(400, 'VALIDATION', 'Không sửa được loại tin này');
        }
        message.set({ content: newContent, edited: true, preview: undefined });
        await message.save();
        Socs.emitToRoom(conversationId, 'message:edit', { conversationId, messageId, newContent });
        previewInBackground(message);
        res.json({ message: 'Đã sửa tin nhắn' });
    },

    deleteMessage: async (req, res) => {
        const { conversationId, messageId } = req.body;
        const message = await requireMessage(messageId, conversationId);
        if (message.contentType === 'system') throw new AppError(400, 'VALIDATION', 'Không xóa được thông báo của nhóm');
        // Quản trị viên gỡ tin của người khác qua báo cáo vi phạm, ở đó có lý do và nhật ký.
        if (!message.sender.equals(req.user._id)) throw new AppError(403, 'FORBIDDEN', 'Bạn chỉ xóa được tin nhắn của mình');
        await removeMessage(message);
        res.json({ message: 'Đã xóa tin nhắn', deletedMessageId: message._id });
    },

    readMessage: async (req, res) => {
        const { conversationId } = req.body;
        assertId(conversationId);
        await requireMember(conversationId, req.user._id);
        res.json({ modifiedCount: await markRead(conversationId, req.user._id) });
    },

    pinMessage: setPinned(true),
    unPinMessage: setPinned(false),

    getMessages: async (req, res) => {
        const page = pageSchema.safeParse(req.query);
        if (!page.success) throw new AppError(400, 'VALIDATION', page.error.issues[0].message);
        const conversation = await requireMember(req.params.id, req.user._id);
        res.json(await listMessages(conversation._id, page.data));
    },
};
