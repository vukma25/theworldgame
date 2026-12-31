import Notification from '../models/notification.js';
import User from '../models/user.js';
import { AppError } from '../shared/errors.js';
import { assertId, deletePrivateConversation } from './chatService.js';
import Socs from './socketService.js';

export const BLOCK_MAX = 500;

/**
 * Chặn: hết là bạn, mất chat riêng và mọi lời mời giữa hai người. Người bị chặn không được báo là bị chặn.
 * Ghi danh sách chặn trước rồi mới dọn, nên một lời chấp nhận kết bạn đến cùng lúc không lọt qua được.
 */
export const blockUser = async (me, otherId) => {
    assertId(otherId, 'Mã người dùng không hợp lệ');
    if (me._id.equals(otherId)) throw new AppError(400, 'VALIDATION', 'Không thể tự chặn chính mình');
    if (!await User.exists({ _id: otherId })) throw new AppError(404, 'NOT_FOUND', 'Người dùng không tồn tại');

    const mine = await User.findOneAndUpdate(
        { _id: me._id, [`blackList.${BLOCK_MAX - 1}`]: { $exists: false } },
        { $addToSet: { blackList: otherId }, $pull: { friends: otherId, friendRequests: { from: otherId } } },
    ).select('friends friendRequests').lean();
    if (!mine) throw new AppError(409, 'BLOCK_LIMIT', `Bạn chỉ chặn được tối đa ${BLOCK_MAX} người`);
    const theirs = await User.findOneAndUpdate(
        { _id: otherId },
        { $pull: { friends: me._id, friendRequests: { from: me._id } } },
    ).select('friends friendRequests').lean();

    const myRequest = await Notification.findOneAndDelete({ userId: otherId, fromUser: me._id, type: 'friend' });
    await Notification.deleteMany({ userId: me._id, fromUser: otherId });
    const deletedCon = await deletePrivateConversation(me._id, otherId);

    // Với người kia, mọi thứ trông như một lần hủy kết bạn, thu hồi hoặc từ chối bình thường.
    const other = String(otherId);
    if (theirs?.friends.some((id) => id.equals(me._id))) Socs.emitToUser(other, 'unfriend', { id: me._id, deletedCon });
    if (theirs?.friendRequests.some(({ from }) => from.equals(me._id))) {
        Socs.emitToUser(other, 'withdraw:request', { another: me._id, notification: myRequest?._id ?? null });
    }
    if (mine.friendRequests.some(({ from }) => from.equals(otherId))) Socs.emitToUser(other, 'withdraw:my:request', { to: me._id });
    Socs.emitToUser(String(me._id), 'block:changed', { id: other, deletedCon });
};

/** Bỏ chặn không khôi phục tình bạn hay chat cũ. */
export const unblockUser = async (me, otherId) => {
    assertId(otherId, 'Mã người dùng không hợp lệ');
    await User.updateOne({ _id: me._id }, { $pull: { blackList: otherId } });
    Socs.emitToUser(String(me._id), 'block:changed', { id: String(otherId), deletedCon: null });
};

/** Người chặn gần nhất đứng đầu. */
export const listBlocked = async (me) => {
    const { blackList } = await User.findById(me._id).select('blackList').populate('blackList', '_id username avatar frame').lean();
    return (blackList ?? []).reverse();
};
