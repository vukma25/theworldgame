import express from 'express';
import { z } from 'zod';
import auth from '../../middleware/auth.js';
import { AppError } from '../../shared/errors.js';
import { byUser, rateLimit } from '../../shared/rateLimit.js';
import { validate } from '../../shared/validate.js';
import { loadPreviewImage } from './preview.js';
import { checkLink } from './risk.js';

const CHECK_LIMIT = { name: 'link-check', limit: 60, windowSec: 60, by: byUser };
const IMAGE_LIMIT = { name: 'link-image', limit: 200, windowSec: 60, failOpen: true };

const isWebUrl = (value) => {
    try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
};
const checkSchema = z.object({ url: z.string().max(5000).refine(isWebUrl, 'Liên kết không hợp lệ') });

const router = express.Router();

router.post('/check', auth, rateLimit(CHECK_LIMIT), validate(checkSchema), async (req, res) => {
    res.json(await checkLink(req.body.url));
});

// Thẻ <img> không gửi được access token, nên đường dẫn này được bảo vệ bằng chữ ký.
router.get('/image', rateLimit(IMAGE_LIMIT), async (req, res) => {
    const image = await loadPreviewImage(req.query.u, req.query.s);
    if (!image) throw new AppError(404, 'NOT_FOUND', 'Không có ảnh');
    res.set({
        'Content-Type': image.type,
        'Cache-Control': 'public, max-age=604800, immutable',
        'Cross-Origin-Resource-Policy': 'cross-origin',
    });
    res.send(image.body);
});

export default router;
