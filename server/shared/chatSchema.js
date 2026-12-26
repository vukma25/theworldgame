import { z } from 'zod';
import { GROUP_MEMBERS_MAX, cleanGroupName, cleanMessage } from './userInput.js';

const cleaned = (clean) => z.unknown().transform((input, context) => {
    const { value, error } = clean(input);
    if (!error) return value;
    context.addIssue({ code: 'custom', message: error });
    return z.NEVER;
});

export const objectId = z.string('Mã không hợp lệ').regex(/^[a-f\d]{24}$/i, 'Mã không hợp lệ');
export const clientId = z.string().regex(/^[\w-]{8,64}$/, 'Mã tin nhắn không hợp lệ').optional();

export const sendSchema = z.object({ conversationId: objectId, content: cleaned(cleanMessage), clientId });
export const editSchema = z.object({ conversationId: objectId, messageId: objectId, newContent: cleaned(cleanMessage) });
export const messageRefSchema = z.object({ conversationId: objectId, messageId: objectId });
export const pageSchema = z.object({
    before: z.coerce.date('Mốc thời gian không hợp lệ').optional(),
    beforeId: objectId.optional(),
    limit: z.coerce.number().int().min(1).max(100).default(30),
}).refine(({ before, beforeId }) => Boolean(before) === Boolean(beforeId), 'Thiếu mốc để tải tin cũ hơn');

const people = z.array(objectId, 'Chọn thành viên').max(GROUP_MEMBERS_MAX - 1, `Nhóm tối đa ${GROUP_MEMBERS_MAX} người`)
    .transform((ids) => [...new Set(ids.map((id) => id.toLowerCase()))]);
export const groupSchema = z.object({
    name: cleaned(cleanGroupName),
    members: people.refine((ids) => ids.length >= 2, 'Chọn ít nhất 2 người bạn để tạo nhóm'),
});
export const groupNameSchema = z.object({ name: cleaned(cleanGroupName) });
export const groupMembersSchema = z.object({ members: people.refine((ids) => ids.length >= 1, 'Chọn ít nhất 1 người') });
export const personSchema = z.object({ userId: objectId });
