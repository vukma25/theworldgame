import express from 'express';
import { objectId } from '../../shared/chatSchema.js';
import { AppError } from '../../shared/errors.js';
import { listQuery } from './schemas.js';
import { listPublished, readPublished } from './service.js';

export * from './service.js';
export { manageQuery, revisionSchema, saveSchema, updateSchema } from './schemas.js';

/** Ai cũng đọc được, không cần đăng nhập. */
export const articleRouter = express.Router();
articleRouter.get('/', async (req, res) => {
    const { success, data } = listQuery.safeParse(req.query);
    if (!success) throw new AppError(400, 'VALIDATION', 'Bộ lọc không hợp lệ');
    res.json(await listPublished(data));
});
articleRouter.get('/:id', async (req, res) => {
    if (!objectId.safeParse(req.params.id).success) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy bài viết');
    res.json(await readPublished(req.params.id));
});
