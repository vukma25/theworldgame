import express from 'express';
import { z } from 'zod';
import { REPORT_CATEGORIES } from '../../models/report.js';
import { objectId } from '../../shared/chatSchema.js';
import { byUser, rateLimit } from '../../shared/rateLimit.js';
import { validate } from '../../shared/validate.js';
import { requireAuth } from '../iam/index.js';
import { fileReport } from './service.js';

const LIMIT = { name: 'report-user', limit: 20, windowSec: 60 * 60, by: byUser };

const common = {
    category: z.enum(REPORT_CATEGORIES, 'Hãy chọn lý do báo cáo'),
    detail: z.string('Mô tả không hợp lệ').trim().max(500, 'Mô tả tối đa 500 ký tự').default(''),
};
const schema = z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('message'), conversationId: objectId, messageId: objectId, ...common }),
    z.object({ kind: z.literal('user'), userId: objectId, ...common }),
], 'Nội dung báo cáo không hợp lệ').refine(({ category, detail }) => category !== 'other' || detail.length >= 5, 'Hãy mô tả vấn đề bạn gặp');

const router = express.Router();
router.post('/', requireAuth, rateLimit(LIMIT), validate(schema), async (req, res) => {
    await fileReport(req.user, req.body);
    res.status(201).json({ message: 'Đã gửi báo cáo' });
});

export default router;
