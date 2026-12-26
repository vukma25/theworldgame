import Message from '../../models/message.js';
import Report from '../../models/report.js';
import Sanction from '../../models/sanction.js';
import User from '../../models/user.js';
import { removeMessage } from '../../services/chatService.js';
import mediaService, { inBackground } from '../../services/mediaService.js';
import { AppError } from '../../shared/errors.js';
import { releaseMedia } from '../report/evidence.js';
import { PAGE, RANK, can, rolesBelow } from './constants.js';
import { change, inform, run, sanction, tellTarget } from './service.js';
import { getUser, loadUser } from './users.js';

const KEEP_DAYS = 180;
const NEW_NAME = 'Người chơi mới';

/** Không ai thấy vụ báo cáo về chính mình. Dưới admin thì cũng không thấy vụ về người ngang hoặc trên quyền. */
const visibleTo = async (viewer) => {
    if (viewer.role === 'admin') return { target: { $ne: viewer._id } };
    const above = Object.keys(RANK).filter((role) => !rolesBelow(viewer.role).includes(role));
    return { target: { $nin: await User.find({ role: { $in: above } }).distinct('_id') } };
};

export const countOpen = async (viewer) => Report.countDocuments({ status: 'open', ...await visibleTo(viewer) });

const excerpt = ({ kind, evidence }) => {
    if (kind === 'user') return evidence.bio.slice(0, 160);
    const { content, contentType } = evidence.messages.find(({ _id }) => String(_id) === String(evidence.messageId));
    return { image: '[Ảnh]', video: '[Video]' }[contentType] ?? content.slice(0, 160);
};

/** Vụ đang chờ: cũ trước, để không ai phải đợi quá lâu. Vụ đã đóng: mới trước. */
export const listReports = async (viewer, { status, target, before }) => {
    const isOpen = status === 'open';
    const filter = { $and: [{ status }, await visibleTo(viewer), target ? { target } : {}] };
    const [rows, total] = await Promise.all([
        Report.find({ ...filter, ...(before && { _id: { [isOpen ? '$gt' : '$lt']: before } }) })
            .sort({ _id: isOpen ? 1 : -1 }).limit(PAGE + 1).populate('target', 'username avatar').lean(),
        Report.countDocuments(filter),
    ]);
    return {
        total,
        hasMore: rows.length > PAGE,
        reports: rows.slice(0, PAGE).map((row) => ({
            _id: row._id, kind: row.kind, target: row.target, status: row.status, outcome: row.outcome, createdAt: row.createdAt,
            count: row.reports.length, categories: [...new Set(row.reports.map(({ category }) => category))], excerpt: excerpt(row),
        })),
    };
};

const loadReport = async (viewer, id) => {
    const report = await Report.findOne({ $and: [{ _id: id }, await visibleTo(viewer)] });
    if (!report) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy báo cáo');
    return report;
};

/** Phần nội dung còn gỡ được: tin chưa bị xóa, hoặc mục nào của hồ sơ đang có dữ liệu. */
const removableOf = async ({ kind, evidence }, user) => {
    if (kind === 'message') return await Message.exists({ _id: evidence.messageId }) ? ['message'] : [];
    return [
        user.username !== NEW_NAME && 'username',
        user.avatar && 'avatar',
        user.bio && 'bio',
        Object.values(user.socialLinks?.toObject?.() ?? {}).some(Boolean) && 'links',
    ].filter(Boolean);
};

export const getReport = async (viewer, id) => {
    const report = await loadReport(viewer, id);
    await report.populate([{ path: 'reports.by', select: 'username' }, { path: 'closedBy', select: 'username' }]);
    const user = await loadUser(report.target);
    const [profile, sanctions, others, removable] = await Promise.all([
        getUser(viewer, user._id),
        Sanction.countDocuments({ user: user._id }),
        Report.countDocuments({ target: user._id, _id: { $ne: report._id }, outcome: 'violation' }),
        removableOf(report, user),
    ]);
    const { evidence: { publicId, ...evidence }, ...rest } = report.toObject();
    const canClose = report.status === 'open' && can(viewer.role, 'report');
    return {
        report: { ...rest, target: undefined, evidence },
        user: profile.user,
        history: { sanctions, violations: others },
        // Chỉ những hình thức người xem được phép dùng với tài khoản này
        actions: canClose ? profile.actions.filter((name) => ['warn', 'mute', 'ban', 'ban_forever'].includes(name)) : [],
        removable: canClose && (report.kind === 'message' || rolesBelow(viewer.role).includes(user.role)) ? removable : [],
        canClose,
    };
};

const removeContent = async (actor, { evidence }, user, parts) => {
    if (parts.includes('message')) {
        const message = await Message.findById(evidence.messageId);
        if (message) await removeMessage(message);
        return;
    }
    const $set = {};
    const $unset = {};
    if (parts.includes('username')) $set.username = NEW_NAME;
    if (parts.includes('bio')) $set.bio = '';
    if (parts.includes('links')) $unset.socialLinks = '';
    if (parts.includes('avatar')) Object.assign($unset, { avatar: '', publicId: '' });
    await change(actor, user, {}, { ...(Object.keys($set).length && { $set }), ...(Object.keys($unset).length && { $unset }) });
    if (parts.includes('avatar') && user.publicId) inBackground(mediaService.destroy(user.publicId), 'Không xóa được ảnh đại diện');
};

export const closeReport = async (actor, id, { outcome, reason, remove, sanction: penalty }) => {
    if (!can(actor.user.role, 'report')) throw new AppError(403, 'FORBIDDEN', 'Bạn không có quyền xử lý báo cáo');
    const report = await loadReport(actor.user, id);
    if (report.status !== 'open') throw new AppError(409, 'CONFLICT', 'Báo cáo này đã được xử lý');
    const user = await loadUser(report.target);
    const removable = await removableOf(report, user);
    // Tin đã bị chính người gửi xóa trong lúc chờ thì bỏ qua, còn chọn sai loại nội dung thì báo lỗi
    if (remove.some((part) => (part === 'message') !== (report.kind === 'message'))) throw new AppError(400, 'VALIDATION', 'Nội dung cần gỡ không hợp lệ');
    const parts = remove.filter((part) => removable.includes(part));
    const actions = [...parts.map((part) => `remove_${part}`), ...(penalty ? [penalty.type] : [])];

    await run(actor, 'close_report', user, { reason, after: { outcome, actions, report: report._id } }, async () => {
        // Nhận vụ trước rồi mới làm, để hai người cùng bấm không phạt hai lần
        const now = new Date();
        const claimed = await Report.updateOne({ _id: report._id, status: 'open' }, {
            status: 'closed', outcome, note: reason, actions, closedBy: actor.user._id, closedAt: now,
            purgeAt: new Date(now.getTime() + KEEP_DAYS * 24 * 60 * 60 * 1000),
        });
        if (!claimed.modifiedCount) throw new AppError(409, 'CONFLICT', 'Báo cáo này vừa được người khác xử lý');
        try {
            if (penalty) await sanction(actor, user._id, { ...penalty, reason });
            if (parts.length) await removeContent(actor, report, user, parts);
        } catch (error) {
            await Report.updateOne({ _id: report._id }, {
                $set: { status: 'open' }, $unset: { outcome: '', note: '', actions: '', closedBy: '', closedAt: '', purgeAt: '' },
            }).catch((failure) => console.error('[admin] Không mở lại được báo cáo', String(report._id), failure.message));
            throw error;
        }
    });

    inBackground(releaseMedia(report), 'Không dọn được file của báo cáo');
    if (parts.length) tellTarget(user, `Một phần nội dung của bạn đã bị gỡ. Lý do: ${reason}`);
    // Không nói đã phạt gì: đó là chuyện riêng giữa ban quản trị và người kia
    const answer = outcome === 'violation'
        ? 'Báo cáo của bạn đã được xem xét và xử lý. Cảm ơn bạn đã giúp giữ cộng đồng lành mạnh.'
        : 'Báo cáo của bạn đã được xem xét. Chúng tôi chưa thấy nội dung này vi phạm quy định.';
    // Lấy lại danh sách: có thể có người báo thêm trong lúc đang xử lý
    const { reports } = await Report.findById(report._id).select('reports').lean();
    reports.forEach(({ by }) => inform(by, answer));
};
