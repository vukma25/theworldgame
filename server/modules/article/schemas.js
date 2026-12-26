import { z } from 'zod';
import { objectId } from '../../shared/chatSchema.js';

export const TEXT_MAX = 60_000;
const BLOCKS_MAX = 500;
const tooLong = `Bài viết tối đa ${TEXT_MAX.toLocaleString('vi-VN')} ký tự`;

/** Bỏ ký tự điều khiển (trừ xuống dòng) và ký tự đảo chiều chữ. */
const clean = (text) => text.normalize('NFC').replace(/\r\n?/g, '\n').replace(/[^\P{Cc}\n]|[\u202A-\u202E\u2066-\u2069]/gu, '');
const line = (max, message) => z.string(message).max(max * 2, message).transform((text) => clean(text).replace(/\s+/g, ' ').trim())
    .refine((text) => text.length <= max, message);

/** Trang ngoài phải là http(s). Trang trong web bắt đầu bằng một dấu "/". */
const isSafeLink = (href) => {
    if (/^\/(?![/\\])/.test(href)) return true;
    try {
        const { protocol, username, password } = new URL(href);
        return ['http:', 'https:'].includes(protocol) && !username && !password;
    } catch {
        return false;
    }
};

// Một đoạn chữ cùng kiểu: { text, bold?, italic?, href? }
const span = z.object({
    text: z.string('Nội dung không hợp lệ').max(TEXT_MAX, tooLong).transform(clean),
    bold: z.literal(true).optional(),
    italic: z.literal(true).optional(),
    href: z.string().max(2000, 'Liên kết quá dài').refine(isSafeLink, 'Liên kết phải bắt đầu bằng http://, https:// hoặc /').optional(),
});
const spans = z.array(span, 'Nội dung không hợp lệ').max(500, 'Đoạn văn có quá nhiều kiểu chữ');

const block = z.discriminatedUnion('type', [
    z.object({ type: z.enum(['p', 'h2', 'h3', 'quote']), spans }),
    z.object({ type: z.enum(['ul', 'ol']), items: z.array(spans).min(1, 'Danh sách trống').max(200, 'Danh sách quá dài') }),
    z.object({ type: z.literal('image'), image: objectId, caption: line(300, 'Chú thích ảnh tối đa 300 ký tự').default('') }),
], 'Nội dung không hợp lệ');

export const spansText = (list) => list.map(({ text }) => text).join('');
export const blockText = ({ spans: list, items, caption }) => (list && spansText(list)) ?? items?.map(spansText).join('\n') ?? caption;

export const saveSchema = z.object({
    title: line(150, 'Tiêu đề tối đa 150 ký tự'),
    summary: line(300, 'Tóm tắt tối đa 300 ký tự'),
    cover: objectId.nullable(),
    blocks: z.array(block, 'Nội dung không hợp lệ').max(BLOCKS_MAX, `Bài viết tối đa ${BLOCKS_MAX} đoạn`)
        .refine((blocks) => blocks.reduce((total, item) => total + blockText(item).length, 0) <= TEXT_MAX, tooLong),
});
export const revisionSchema = z.object({ revision: z.number('Thiếu phiên bản bài viết').int().min(1) });
export const updateSchema = saveSchema.extend(revisionSchema.shape);

export const listQuery = z.object({
    // "<thời điểm đăng>-<mã bài>" của bài cuối cùng đã tải
    before: z.string().regex(/^\d{1,15}-[a-f\d]{24}$/).optional(),
    limit: z.coerce.number().int().min(1).max(24).default(12),
});
export const manageQuery = z.object({ status: z.enum(['draft', 'published']).optional(), before: objectId.optional() });
