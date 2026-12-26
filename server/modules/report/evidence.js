import Conversation from '../../models/conversation.js';
import Message from '../../models/message.js';
import Report from '../../models/report.js';
import mediaService, { inBackground } from '../../services/mediaService.js';

const AROUND = 5;

const copy = ({ _id, sender, content, contentType, sentAt, edited }) => ({
    _id, sender: sender && { _id: sender._id, username: sender.username }, content, contentType, sentAt, edited: Boolean(edited),
});

/** Tin bị báo cáo và vài tin trước sau, đủ để hiểu câu chuyện mà không phải mở cả cuộc trò chuyện. */
export const messageEvidence = async (message, conversation) => {
    const near = (condition, order) => Message.find({ conversationId: message.conversationId, _id: { $ne: message._id }, ...condition })
        .sort({ sentAt: order, _id: order }).limit(AROUND).populate('sender', 'username').lean();
    const [before, after] = await Promise.all([near({ sentAt: { $lte: message.sentAt } }, -1), near({ sentAt: { $gt: message.sentAt } }, 1)]);
    await message.populate('sender', 'username');
    return {
        messageId: message._id,
        conversationId: conversation._id,
        conversation: { type: conversation.type, name: conversation.name ?? null },
        publicId: message.publicId ?? null,
        messages: [...before.reverse(), message, ...after].map(copy),
    };
};

export const profileEvidence = ({ username, avatar, bio, socialLinks }) => ({
    username, avatar: avatar ?? null, bio: bio ?? '', socialLinks: Object.values(socialLinks?.toObject?.() ?? socialLinks ?? {}).filter(Boolean),
});

const isOpen = (filter) => Report.exists({ status: 'open', ...filter });

// --- Giữ file trên Cloudinary tới khi xử lý xong ---

/** Gọi khi một tin bị xóa. Tin đang bị báo cáo thì để file lại, dọn lúc đóng vụ. */
export const discardMessageMedia = async ({ _id, publicId, contentType }) => {
    if (publicId && !await isOpen({ subject: `message:${_id}` })) await mediaService.destroy(publicId, contentType);
};

/** Gọi khi cả cuộc trò chuyện bị xóa, ví dụ hủy kết bạn ngay sau khi quấy rối. */
export const discardConversationMedia = async (conversationId) => {
    if (!await isOpen({ 'evidence.conversationId': conversationId })) await mediaService.destroyConversation(conversationId);
};

/** Đóng vụ rồi: dọn những file đáng lẽ đã bị xóa trong lúc chờ. */
export const releaseMedia = async ({ kind, evidence }) => {
    if (kind !== 'message' || !evidence.publicId) return;
    const { messageId, conversationId, publicId, messages } = evidence;
    if (!await Conversation.exists({ _id: conversationId })) {
        inBackground(discardConversationMedia(conversationId), 'Không xóa được file của cuộc trò chuyện');
    } else if (!await Message.exists({ _id: messageId })) {
        const { contentType } = messages.find(({ _id }) => String(_id) === String(messageId));
        inBackground(discardMessageMedia({ _id: messageId, publicId, contentType }), 'Không xóa được file của tin nhắn');
    }
};
