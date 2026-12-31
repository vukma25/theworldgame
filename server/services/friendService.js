import Notification from '../models/notification.js';
import User from '../models/user.js';
import { AppError } from '../shared/errors.js';
import { assertId, deletePrivateConversation, ensurePrivateConversation } from './chatService.js';
import Socs from './socketService.js';

const loadOther = async (me, otherId) => {
    assertId(otherId, 'Mã người dùng không hợp lệ');
    if (me._id.equals(otherId)) throw new AppError(400, 'VALIDATION', 'Không thể tự kết bạn với chính mình');
    // Người đã chặn mình thì coi như không tồn tại, giống trang hồ sơ và tìm kiếm.
    const other = await User.findOne({ _id: otherId, blackList: { $ne: me._id } }).select('_id username avatar');
    if (!other) throw new AppError(404, 'NOT_FOUND', 'Người dùng không tồn tại');
    return other;
};

/** Xóa lời mời của `from` trong hộp thư của `to`. false: không có lời mời nào (hoặc nơi khác vừa xử lý xong). */
const takeRequest = async (to, from) => {
    const { modifiedCount } = await User.updateOne(
        { _id: to, 'friendRequests.from': from },
        { $pull: { friendRequests: { from } } },
    );
    return modifiedCount === 1;
};

const removeRequestNotice = (to, from) => Notification.findOneAndDelete({ userId: to, fromUser: from, type: 'friend' });

export const areFriends = async (userId, otherIds) => (
    await User.countDocuments({ _id: { $in: otherIds }, friends: userId }) === otherIds.length
);

export const sendRequest = async (me, otherId) => {
    const other = await loadOther(me, otherId);
    if (await User.exists({ _id: me._id, blackList: other._id })) {
        throw new AppError(409, 'BLOCKED', 'Bạn đang chặn người này, hãy bỏ chặn trước khi kết bạn');
    }
    if (await User.exists({ _id: me._id, 'friendRequests.from': other._id })) {
        throw new AppError(409, 'REQUEST_INCOMING', 'Người này đã gửi lời mời cho bạn, hãy chấp nhận lời mời đó');
    }
    // Điều kiện nằm ngay trong lệnh ghi, nên bấm nhiều lần cũng chỉ có một lời mời.
    const { modifiedCount } = await User.updateOne(
        { _id: other._id, friends: { $ne: me._id }, blackList: { $ne: me._id }, 'friendRequests.from': { $ne: me._id } },
        { $push: { friendRequests: { from: me._id, status: 'pending' } } },
    );
    if (!modifiedCount) throw new AppError(409, 'ALREADY_REQUESTED', 'Hai bạn đã là bạn bè hoặc lời mời đã được gửi');

    const notification = await Notification.create({ userId: other._id, type: 'friend', fromUser: me._id });
    Socs.emitToUser(String(other._id), 'notification:new:friend:request', {
        id: notification._id, user: me._id, type: notification.type, unread: notification.unread,
        username: me.username, avatar: me.avatar, frame: me.frame,
    });
    Socs.emitToUser(String(me._id), 'sent:new:friend:request', { to: other._id });
    return other;
};

export const respondToRequest = async (me, otherId, response) => {
    if (!['accept', 'reject'].includes(response)) throw new AppError(400, 'VALIDATION', 'Phản hồi không hợp lệ');
    const other = await loadOther(me, otherId);
    if (!await takeRequest(me._id, other._id)) throw new AppError(404, 'NOT_FOUND', 'Lời mời không còn tồn tại');

    let conversationId = null;
    if (response === 'accept') {
        let added;
        try {
            added = await Promise.all([
                User.updateOne({ _id: me._id, blackList: { $ne: other._id } }, { $addToSet: { friends: other._id } }),
                User.updateOne({ _id: other._id, blackList: { $ne: me._id } }, { $addToSet: { friends: me._id }, $pull: { friendRequests: { from: me._id } } }),
            ]);
        } catch (error) {
            // Trả lại lời mời để người dùng bấm chấp nhận lần nữa.
            await User.updateOne({ _id: me._id }, { $push: { friendRequests: { from: other._id, status: 'pending' } } });
            throw error;
        }
        // Một trong hai vừa chặn người kia
        if (added.some(({ matchedCount }) => !matchedCount)) {
            await Promise.all([
                User.updateOne({ _id: me._id }, { $pull: { friends: other._id } }),
                User.updateOne({ _id: other._id }, { $pull: { friends: me._id } }),
            ]);
            throw new AppError(404, 'NOT_FOUND', 'Lời mời không còn tồn tại');
        }
        conversationId = (await ensurePrivateConversation(me._id, other._id)).id;
    }

    const [oldNotice, notification] = await Promise.all([
        removeRequestNotice(me._id, other._id),
        Notification.create({
            userId: other._id,
            type: 'friend:response',
            fromUser: me._id,
            content: response === 'accept'
                ? `${me.username} đã chấp nhận lời mời kết bạn. Hai bạn có thể nhắn tin cho nhau`
                : `${me.username} đã từ chối lời mời kết bạn`,
        }),
    ]);
    Socs.emitToUser(String(other._id), 'notification:new:friend:response', {
        id: notification._id, content: notification.content, type: notification.type, unread: notification.unread,
        res: { type: response, id: me._id },
    });
    Socs.emitToUser(String(me._id), 'notification:delete:friend:request', {
        oldId: oldNotice?._id ?? null, res: { type: response, id: other._id },
    });
    return { user: other._id, conversationId };
};

export const withdrawRequest = async (me, otherId) => {
    const other = await loadOther(me, otherId);
    if (!await takeRequest(other._id, me._id)) throw new AppError(404, 'NOT_FOUND', 'Lời mời không còn tồn tại');
    const notice = await removeRequestNotice(other._id, me._id);
    Socs.emitToUser(String(other._id), 'withdraw:request', { another: me._id, notification: notice?._id ?? null });
    Socs.emitToUser(String(me._id), 'withdraw:my:request', { to: other._id });
};

/** Hủy kết bạn cũng xóa chat riêng của hai người. Nhóm chung không bị ảnh hưởng. */
export const removeFriend = async (me, otherId) => {
    const other = await loadOther(me, otherId);
    await Promise.all([
        User.updateOne({ _id: me._id }, { $pull: { friends: other._id } }),
        User.updateOne({ _id: other._id }, { $pull: { friends: me._id } }),
    ]);
    const deletedCon = await deletePrivateConversation(me._id, other._id);
    Socs.emitToUser(String(me._id), 'unfriend', { id: other._id, deletedCon });
    Socs.emitToUser(String(other._id), 'unfriend', { id: me._id, deletedCon });
};
