import { z } from 'zod';
import { SOCIAL_TYPES, cleanBio, cleanSocialLink, cleanUsername } from './userInput.js';

// optional: để trường bị thiếu cũng đi qua clean và nhận thông báo lỗi riêng.
const cleaned = (clean) => z.unknown().optional().transform((input, ctx) => {
    const { value, error } = clean(input);
    if (error === undefined) return value;
    ctx.addIssue({ code: 'custom', message: error });
    return z.NEVER;
});

/** Trường lạ (email, role, ...) bị zod bỏ đi, không bao giờ tới database. */
export const updateProfileSchema = z.object({
    id: z.string(),
    username: cleaned(cleanUsername),
    bio: cleaned(cleanBio),
    socialLinks: z.object(Object.fromEntries(
        SOCIAL_TYPES.map((type) => [type, cleaned((input) => cleanSocialLink(type, input ?? ''))]),
    ), 'Liên kết không hợp lệ'),
});
