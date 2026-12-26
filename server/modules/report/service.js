import Message from '../../models/message.js';
import Report from '../../models/report.js';
import User from '../../models/user.js';
import { requireMember } from '../../services/chatService.js';
import { AppError } from '../../shared/errors.js';
import { messageEvidence, profileEvidence } from './evidence.js';

const notSelf = () => new AppError(400, 'VALIDATION', 'Bạn không thể báo cáo chính mình');

const describe = async (me, { kind, conversationId, messageId, userId }) => {
    if (kind === 'user') {
        if (me._id.equals(userId)) throw notSelf();
        const user = await User.findById(userId);
        if (!user) throw new AppError(404, 'NOT_FOUND', 'Người dùng không tồn tại');
        return { subject: `user:${user._id}`, target: user._id, evidence: () => profileEvidence(user) };
    }
    const conversation = await requireMember(conversationId, me._id);
    const message = await Message.findById(messageId);
    if (!message?.conversationId.equals(conversation._id)) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy tin nhắn');
    if (message.contentType === 'system') throw new AppError(400, 'VALIDATION', 'Không báo cáo được thông báo của nhóm');
    if (message.sender.equals(me._id)) throw notSelf();
    return { subject: `message:${message._id}`, target: message.sender, evidence: () => messageEvidence(message, conversation) };
};

/** Mỗi người báo một lần cho một vụ đang mở. Điều kiện nằm trong lệnh ghi nên bấm dồn dập cũng không báo trùng. */
export const fileReport = async (me, { kind, category, detail, ...ref }) => {
    const { subject, target, evidence } = await describe(me, { kind, ...ref });
    const entry = { by: me._id, category, detail, at: new Date() };
    const join = async () => (await Report.updateOne({ subject, status: 'open', 'reports.by': { $ne: me._id } }, { $push: { reports: entry } })).modifiedCount;

    if (await join()) return;
    try {
        await Report.create({ subject, kind, target, evidence: await evidence(), reports: [entry] });
    } catch (error) {
        if (error.code !== 11000) throw error;
        // Vụ đang mở rồi: hoặc người khác vừa mở chen ngang, hoặc chính mình đã báo
        if (!await join()) throw new AppError(409, 'ALREADY_REPORTED', 'Bạn đã báo cáo nội dung này. Chúng tôi đang xem xét.');
    }
};
