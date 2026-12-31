import { z } from 'zod';
import { USER_ROLES } from '../../models/user.js';
import { THEMES } from '../site/themes.js';
import { objectId } from '../../shared/chatSchema.js';
import { MAX_HOURS } from './constants.js';

const reason = z.string('Vui lòng nhập lý do').trim().min(5, 'Lý do phải có ít nhất 5 ký tự').max(500, 'Lý do tối đa 500 ký tự');
const hours = z.number('Thời hạn không hợp lệ').int('Thời hạn không hợp lệ').min(1, 'Thời hạn ít nhất 1 giờ').max(MAX_HOURS, 'Thời hạn tối đa 365 ngày');
// Mã ván đơn là ObjectId, mã trận online là chuỗi ngẫu nhiên
const resultId = z.string('Mã kết quả không hợp lệ').regex(/^[\w.-]{1,64}$/, 'Mã kết quả không hợp lệ');
const ids = z.array(resultId, 'Hãy chọn kết quả').min(1, 'Hãy chọn ít nhất một kết quả').max(100, 'Mỗi lần tối đa 100 kết quả');
const board = z.string('Bảng xếp hạng không hợp lệ').max(40, 'Bảng xếp hạng không hợp lệ');

const penalty = (extra) => z.discriminatedUnion('type', [
    z.object({ type: z.literal('warn'), ...extra }),
    z.object({ type: z.literal('mute'), hours, ...extra }),
    // null là khóa vĩnh viễn, phải ghi rõ chứ không được bỏ trống
    z.object({ type: z.literal('ban'), hours: hours.nullable(), ...extra }),
], 'Hình thức xử lý không hợp lệ');

export const schemas = Object.freeze({
    unlock: z.object({ code: z.string('Vui lòng nhập mã xác thực').trim().min(6, 'Mã xác thực không hợp lệ').max(20, 'Mã xác thực không hợp lệ') }),
    reason: z.object({ reason }),
    sanction: penalty({ reason }),
    closeReport: z.object({
        outcome: z.enum(['violation', 'dismissed'], 'Hãy chọn kết luận'),
        reason,
        remove: z.array(z.enum(['message', 'username', 'avatar', 'bio', 'links'], 'Nội dung cần gỡ không hợp lệ')).max(5).default([]),
        sanction: penalty({}).nullable().default(null),
    }).refine(({ outcome, remove, sanction }) => (outcome === 'violation') === Boolean(remove.length || sanction),
        'Có vi phạm thì chọn ít nhất một cách xử lý, không vi phạm thì không xử lý gì'),
    voidResults: z.object({ board, ids: ids.nullable(), reason }),
    restoreResults: z.object({ board, ids, reason }),
    resetRating: z.object({ board, refund: z.boolean('Lựa chọn không hợp lệ'), reason }),
    announce: z.object({
        content: z.string('Vui lòng nhập nội dung').trim().min(5, 'Nội dung phải có ít nhất 5 ký tự').max(300, 'Nội dung tối đa 300 ký tự'),
        level: z.enum(['info', 'warning'], 'Loại thông báo không hợp lệ'),
        // null là hiện tới khi gỡ
        hours: hours.nullable(),
    }),
    // null là về giao diện thường
    theme: z.object({ theme: z.enum(Object.keys(THEMES), 'Không có giao diện này').nullable() }),
    closeGame: z.object({ message: z.string('Lời nhắn không hợp lệ').trim().max(200, 'Lời nhắn tối đa 200 ký tự').default(''), reason }),
    lift: z.object({ type: z.enum(['ban', 'mute'], 'Hình thức xử lý không hợp lệ'), reason }),
    role: z.object({ role: z.enum(USER_ROLES, 'Vai trò không hợp lệ'), reason }),
});

export const queries = Object.freeze({
    users: z.object({
        q: z.string().trim().max(254).default(''),
        role: z.enum(USER_ROLES).optional(),
        status: z.enum(['banned', 'muted']).optional(),
        before: objectId.optional(),
    }),
    reports: z.object({ status: z.enum(['open', 'closed']).default('open'), target: objectId.optional(), before: objectId.optional() }),
    results: z.object({ board, before: resultId.optional() }),
    audit: z.object({ target: objectId.optional(), action: z.string().max(30).regex(/^[a-z_]+$/).optional(), before: objectId.optional() }),
});
