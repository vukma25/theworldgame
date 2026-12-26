import Notification from '../../models/notification.js';
import Sanction from '../../models/sanction.js';
import User from '../../models/user.js';
import { sendModerationNotice } from '../../services/emailService.js';
import Socs from '../../services/socketService.js';
import { AppError } from '../../shared/errors.js';
import { formatTime } from '../../shared/formatTime.js';
import { startTicker } from '../../shared/ticker.js';
import { revokeUserSessions } from '../iam/index.js';
import { audited } from './audit.js';
import { can, rolesBelow } from './constants.js';
import { loadUser } from './users.js';

const forbidden = (message) => new AppError(403, 'FORBIDDEN', message);
const conflict = (message) => new AppError(409, 'CONFLICT', message);

/** `actor` là { user, ip }. Trả về tài khoản bị tác động sau khi chắc chắn người này có quyền. */
export const targetOf = async ({ user }, id, permission) => {
    if (!can(user.role, permission)) throw forbidden('Bạn không có quyền thực hiện thao tác này');
    if (user._id.equals(id)) throw forbidden('Bạn không thể tự xử lý tài khoản của mình');
    const target = await loadUser(id);
    if (!rolesBelow(user.role).includes(target.role)) throw forbidden('Bạn chỉ xử lý được người có vai trò thấp hơn mình');
    return target;
};

export const run = ({ user, ip }, action, target, { reason, before, after }, work) => audited({
    actor: user._id, actorRole: user.role, action, target: target?._id ?? null, reason, before, after, ip,
}, work);

/** Điều kiện nằm ngay trong lệnh ghi: hai người cùng xử lý một lúc, hoặc đối phương vừa được lên chức, thì lệnh sau trượt. */
export const change = async ({ user }, target, condition, update) => {
    const { modifiedCount } = await User.updateOne({ _id: target._id, role: { $in: rolesBelow(user.role) }, ...condition }, update);
    if (!modifiedCount) throw conflict('Tài khoản vừa được người khác thay đổi. Hãy tải lại trang.');
};

/** Báo trong trang. Thao tác đã xong rồi nên lỗi ở đây chỉ ghi lại. */
export const inform = (userId, content) => {
    Notification.create({ userId, type: 'system', content })
        .then(() => Socs.emitToUser(String(userId), 'notification:refresh', {}))
        .catch((error) => console.error('[admin] Không gửi được thông báo:', error.message));
};

/** Người bị xử lý nhận thêm email, vì có thể họ không còn đăng nhập được. */
export const tellTarget = (target, content) => {
    if (target.email) sendModerationNotice({ to: target.email, content });
    inform(target._id, content);
};

const SANCTIONS = {
    warn: { text: (reason) => `Bạn bị cảnh cáo. Lý do: ${reason}` },
    mute: {
        text: (reason, until) => `Bạn bị cấm chat đến ${formatTime(until)}. Lý do: ${reason}`,
        // Hạn cũ đã qua thì coi như không còn bị cấm
        condition: () => ({ $or: [{ 'mute.until': { $exists: false } }, { 'mute.until': null }, { 'mute.until': { $lte: new Date() } }] }),
        update: (mute) => ({ $set: { mute } }),
    },
    ban: {
        text: (reason, until) => `Tài khoản của bạn bị khóa ${until ? `đến ${formatTime(until)}` : 'vĩnh viễn'}. Lý do: ${reason}`,
        condition: () => ({ isBanned: { $ne: true } }),
        update: (ban) => ({ $set: { isBanned: true, ban } }),
    },
};

export const sanction = async (actor, id, { type, reason, hours }) => {
    const target = await targetOf(actor, id, type === 'ban' && hours === null ? 'ban_forever' : type);
    if (type === 'ban' && target.isBanned) throw conflict('Tài khoản này đang bị khóa. Hãy mở khóa trước rồi đặt thời hạn mới.');
    if (type === 'mute' && target.mute?.until > new Date()) throw conflict('Người này đang bị cấm chat. Hãy gỡ trước rồi đặt thời hạn mới.');

    const until = hours ? new Date(Date.now() + hours * 60 * 60 * 1000) : null;
    const { text, condition, update } = SANCTIONS[type];
    await run(actor, type, target, { reason, after: type === 'warn' ? undefined : { until } }, async () => {
        if (update) await change(actor, target, condition(), update({ until, reason }));
        // Hủy phiên trước khi làm gì khác, bước sau có lỗi thì người bị khóa cũng đã ra ngoài
        if (type === 'ban') await revokeUserSessions(target._id);
        await Sanction.create({ user: target._id, type, reason, expiresAt: until, by: actor.user._id });
    });
    tellTarget(target, text(reason, until));
};

export const lift = async (actor, id, { type, reason }) => {
    const target = await targetOf(actor, id, type);
    const current = type === 'ban' ? target.isBanned && { until: target.ban?.until ?? null } : target.mute?.until > new Date() && { until: target.mute.until };
    if (!current) throw conflict(type === 'ban' ? 'Tài khoản này không bị khóa' : 'Người này không bị cấm chat');
    if (type === 'ban' && !current.until && !can(actor.user.role, 'ban_forever')) throw forbidden('Chỉ admin mở được tài khoản bị khóa vĩnh viễn');

    await run(actor, type === 'ban' ? 'unban' : 'unmute', target, { reason, before: current }, async () => {
        // Kèm thời hạn đã xem: lỡ admin vừa đổi thành khóa vĩnh viễn thì lệnh này không được mở nhầm
        await change(actor, target, type === 'ban' ? { isBanned: true, 'ban.until': current.until } : { 'mute.until': current.until },
            type === 'ban' ? { $set: { isBanned: false }, $unset: { ban: '' } } : { $unset: { mute: '' } });
        const now = new Date();
        await Sanction.updateMany(
            { user: target._id, type, liftedAt: null, $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] },
            { liftedAt: now, liftedBy: actor.user._id, liftReason: reason },
        );
    });
    tellTarget(target, type === 'ban' ? 'Tài khoản của bạn đã được mở khóa.' : 'Bạn đã được phép chat trở lại.');
};

export const revokeSessions = async (actor, id, { reason }) => {
    const target = await targetOf(actor, id, 'revoke_sessions');
    await run(actor, 'revoke_sessions', target, { reason }, () => revokeUserSessions(target._id));
};

export const changeRole = async (actor, id, { role, reason }) => {
    const target = await targetOf(actor, id, 'role');
    if (role === target.role) throw conflict('Người này đang giữ đúng vai trò đó');
    if (target.isBanned) throw conflict('Hãy mở khóa tài khoản trước khi đổi vai trò');
    await run(actor, 'role', target, { reason, before: { role: target.role }, after: { role } }, () => (
        change(actor, target, { role: target.role, isBanned: { $ne: true } }, { $set: { role } })
    ));
    tellTarget(target, `Vai trò của bạn đã đổi thành ${role}.`);
};

/** Mở các tài khoản đã hết hạn khóa. Cấm chat thì so thẳng với giờ hiện tại nên không cần. */
export const releaseExpired = (now = new Date()) => User.updateMany(
    { isBanned: true, 'ban.until': { $lte: now } },
    { $set: { isBanned: false }, $unset: { ban: '' } },
);

export const startBanReleaser = () => startTicker('ban-release', 30_000, () => releaseExpired());
