import Conversation from '../models/conversation.js';
import Message from '../models/message.js';
import User from '../models/user.js';
import { getPreview } from '../modules/link/index.js';
import { discardConversationMedia, discardMessageMedia } from '../modules/report/evidence.js';
import { AppError } from '../shared/errors.js';
import { consumeLimit } from '../shared/rateLimit.js';
import { splitLinks } from '../shared/userInput.js';
import { isValidObjectId } from '../utils/validateId.js';
import mediaService, { inBackground } from './mediaService.js';
import Socs from './socketService.js';

const PERSON = '_id username avatar frame';
const MESSAGE_FIELDS = '_id conversationId sender sentAt content contentType media preview readBy edited pinned clientId';
const PREVIEW_LIMIT = { name: 'link-preview', limit: 20, windowSec: 60 };

export const assertId = (id, message = 'Mã không hợp lệ') => {
    if (typeof id === 'object' || !isValidObjectId(id)) throw new AppError(400, 'VALIDATION', message);
};

/** Trả về cuộc trò chuyện nếu người dùng là thành viên, nếu không thì ném 400/404/403. */
export const requireMember = async (conversationId, userId, type) => {
    assertId(conversationId, 'Mã cuộc trò chuyện không hợp lệ');
    const conversation = await Conversation.findById(conversationId).select('+avatarPublicId');
    if (!conversation || (type && conversation.type !== type)) {
        throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy cuộc trò chuyện');
    }
    if (!conversation.members.some((member) => member.equals(userId))) {
        throw new AppError(403, 'FORBIDDEN', 'Bạn không thuộc cuộc trò chuyện này');
    }
    return conversation;
};

const lastMessageOf = (message) => message && {
    _id: message._id,
    content: message.content.slice(0, 200),
    contentType: message.contentType,
    sender: message.sender,
    sentAt: message.sentAt,
};

/** Danh sách cuộc trò chuyện của một người. Chỉ trả số chưa đọc của chính người đó. */
export const listConversations = async (userId, filter = {}) => {
    const conversations = await Conversation.find({ ...filter, members: userId })
        .populate('lastMessage', '_id content contentType sender sentAt')
        .populate({ path: 'pinnedMessage', select: MESSAGE_FIELDS, populate: { path: 'sender', select: PERSON } })
        .lean();

    // Kênh công khai có thể chứa mọi người dùng, nên không tải thành viên của nó.
    const wanted = conversations.filter(({ type }) => type !== 'public').flatMap(({ members }) => members);
    const people = new Map((await User.find({ _id: { $in: wanted } }).select(PERSON).lean())
        .map((person) => [String(person._id), person]));

    return conversations.map((conversation) => ({
        _id: conversation._id,
        type: conversation.type,
        name: conversation.name,
        avatar: conversation.avatar,
        owner: conversation.owner,
        members: conversation.type === 'public' ? [] : conversation.members.map((id) => people.get(String(id))).filter(Boolean),
        memberCount: conversation.members.length,
        pinnedMessage: conversation.pinnedMessage ?? [],
        lastMessage: lastMessageOf(conversation.lastMessage) ?? null,
        unreadCount: conversation.unread?.find(({ user }) => user.equals(userId))?.count ?? 0,
        createdAt: conversation.createdAt,
    }));
};

/** Đưa cuộc trò chuyện tới các thiết bị đang mở của những người này và cho họ vào phòng. */
export const announceConversation = async (conversationId, userIds) => {
    await Promise.all(userIds.map(async (userId) => {
        Socs.joinRoom(userId, conversationId);
        const [conversation] = await listConversations(userId, { _id: conversationId });
        if (conversation) Socs.emitToUser(String(userId), 'conversation:new', conversation);
    }));
};

/** Báo thông tin nhóm mới nhất cho mọi thành viên. */
export const broadcastConversation = async (conversationId) => {
    const conversation = await Conversation.findById(conversationId).populate('members', PERSON).lean();
    if (!conversation) return;
    const { _id, name, avatar, owner, members } = conversation;
    Socs.emitToRoom(String(_id), 'conversation:update', { _id, name, avatar, owner, members, memberCount: members.length });
};

const attachPreview = async (message) => {
    const link = splitLinks(message.content).find(({ url }) => url);
    if (!link) return;
    await consumeLimit(PREVIEW_LIMIT, message.sender);
    const preview = await getPreview(link.url);
    if (!preview) return;
    // Khớp cả content: tin có thể đã bị sửa trong lúc chờ.
    const updated = await Message.updateOne({ _id: message._id, content: message.content }, { preview });
    if (!updated.matchedCount) return;
    Socs.emitToRoom(String(message.conversationId), 'message:preview', {
        conversationId: message.conversationId, messageId: message._id, preview,
    });
};

/** Chạy sau khi đã trả lời người gửi, trang đích chậm không làm chậm việc gửi tin. */
export const previewInBackground = (message) => {
    attachPreview(message).catch((error) => {
        if (!(error instanceof AppError)) console.error('Xem trước liên kết lỗi:', error.message);
    });
};

const describe = async (id) => Message.findById(id).select(MESSAGE_FIELDS).populate('sender', PERSON).lean();

export const postMessage = async (conversationId, senderId, fields) => {
    let message;
    try {
        message = await Message.create({ ...fields, conversationId, sender: senderId, sentAt: new Date(), readBy: [senderId] });
    } catch (error) {
        if (error.code !== 11000 || !fields.clientId) throw error;
        const existing = await Message.findOne({ sender: senderId, clientId: fields.clientId });
        if (!existing?.conversationId.equals(conversationId)) throw new AppError(409, 'DUPLICATE', 'Mã tin nhắn bị trùng');
        return describe(existing._id);
    }
    await Conversation.updateOne(
        { _id: conversationId },
        { $set: { lastMessage: message._id }, $inc: { 'unread.$[other].count': 1 } },
        { arrayFilters: [{ 'other.user': { $ne: message.sender } }] },
    );
    const view = await describe(message._id);
    Socs.emitToRoom(String(conversationId), 'message:new', view);
    if (message.contentType === 'text') previewInBackground(message);
    return view;
};

export const postSystemMessage = (conversationId, actorId, content) => (
    postMessage(conversationId, actorId, { content, contentType: 'system' })
);

/** Trang tin mới nhất, hoặc trang ngay trước mốc `before`. Dùng mốc thay cho skip nên không lặp hay sót khi có tin mới. */
export const listMessages = async (conversationId, { before, beforeId, limit }) => {
    const older = before && {
        $or: [{ sentAt: { $lt: before } }, { sentAt: before, _id: { $lt: beforeId } }],
    };
    const messages = await Message.find({ conversationId, ...older })
        .sort({ sentAt: -1, _id: -1 })
        .limit(limit + 1)
        .select(MESSAGE_FIELDS)
        .populate('sender', PERSON)
        .lean();
    const hasMore = messages.length > limit;
    return { messages: messages.slice(0, limit).reverse(), hasMore };
};

export const markRead = async (conversationId, userId) => {
    const before = await Conversation.findOneAndUpdate(
        { _id: conversationId, unread: { $elemMatch: { user: userId, count: { $gt: 0 } } } },
        { $set: { 'unread.$.count': 0 } },
        { timestamps: false },
    ).select('unread').lean();
    if (!before) return 0;

    // Chỉ đụng tới đúng số tin chưa đọc, không quét cả lịch sử.
    const { count } = before.unread.find(({ user }) => user.equals(userId));
    const recent = await Message.find({ conversationId, sender: { $ne: userId } })
        .sort({ sentAt: -1, _id: -1 }).limit(count).select('_id').lean();
    const messageIds = recent.map(({ _id }) => _id);
    await Message.updateMany({ _id: { $in: messageIds } }, { $addToSet: { readBy: userId } });

    Socs.emitToUser(String(userId), 'unread:update', { conversationId, unread: 0 });
    Socs.emitToRoom(String(conversationId), 'message:read', { conversationId, userId, messageIds });
    return messageIds.length;
};

const withUnread = (members) => ({ members, unread: members.map((user) => ({ user, count: 0 })) });

/** Lấy hoặc tạo chat riêng. Gọi đồng thời hai lần vẫn chỉ có một cuộc trò chuyện. */
export const ensurePrivateConversation = async (first, second) => {
    // Chat tạo trước khi có pairKey
    const existing = await Conversation.findOne({ type: 'private', members: { $all: [first, second], $size: 2 } }).select('_id');
    if (existing) return { id: existing._id, created: false };
    const pairKey = [String(first), String(second)].sort().join(':');
    try {
        const conversation = await Conversation.create({ type: 'private', pairKey, ...withUnread([first, second]) });
        await announceConversation(conversation._id, [first, second]);
        return { id: conversation._id, created: true };
    } catch (error) {
        if (error.code !== 11000) throw error;
        return { id: (await Conversation.findOne({ pairKey }).select('_id'))._id, created: false };
    }
};

export const createGroup = async ({ name, ownerId, memberIds }) => {
    const conversation = await Conversation.create({ type: 'group', name, owner: ownerId, ...withUnread([ownerId, ...memberIds]) });
    await announceConversation(conversation._id, conversation.members);
    return conversation._id;
};

/** Xóa một tin với mọi người. Nơi gọi tự kiểm tra quyền. */
export const removeMessage = async (message) => {
    const { conversationId } = message;
    await message.deleteOne();
    const latest = await Message.findOne({ conversationId }).sort({ sentAt: -1, _id: -1 })
        .select('_id content contentType sender sentAt').lean();
    await Conversation.updateOne({ _id: conversationId }, { $pull: { pinnedMessage: message._id } });
    // Chỉ sửa nếu tin vừa xóa đúng là tin cuối, để không đè lên tin mới đến.
    await Conversation.updateOne({ _id: conversationId, lastMessage: message._id }, { lastMessage: latest?._id ?? null });
    inBackground(discardMessageMedia(message), 'Không xóa được file của tin nhắn');
    Socs.emitToRoom(String(conversationId), 'message:delete', { conversationId, deletedMessageId: message._id, lastMessage: latest });
};

/** Xóa chat riêng của hai người. Nhóm chung không bị ảnh hưởng. Trả về mã chat đã xóa, hoặc null. */
export const deletePrivateConversation = async (first, second) => {
    const conversation = await Conversation.findOne({
        type: 'private', members: { $all: [first, second], $size: 2 },
    }).select('_id');
    if (conversation) await deleteConversation(conversation._id);
    return conversation?._id ?? null;
};

/** Xóa cuộc trò chuyện cùng tin nhắn và file của nó. */
export const deleteConversation = async (conversationId) => {
    const hasMedia = await Message.exists({ conversationId, contentType: { $in: ['image', 'video'] } });
    const conversation = await Conversation.findByIdAndDelete(conversationId).select('+avatarPublicId');
    await Message.deleteMany({ conversationId });
    if (hasMedia) inBackground(discardConversationMedia(conversationId), 'Không xóa được file của cuộc trò chuyện');
    if (conversation?.avatarPublicId) inBackground(mediaService.destroy(conversation.avatarPublicId), 'Không xóa được ảnh nhóm');
};
