import express from 'express';
import { z } from 'zod';
import { validate } from '../../shared/validate.js';
import { requireAuth } from '../iam/index.js';
import { fillCell, startGame } from './service.js';
import { VARIANTS } from './variants.js';

const startSchema = z.object({
    size: z.literal(Object.keys(VARIANTS).map(Number), 'Kích thước không hợp lệ'),
    difficulty: z.string('Độ khó không hợp lệ'),
}).refine(({ size, difficulty }) => Object.hasOwn(VARIANTS[size], difficulty), { path: ['difficulty'], message: 'Độ khó không hợp lệ' });
const fillSchema = z.object({
    index: z.number('Ô không hợp lệ').int('Ô không hợp lệ').min(0, 'Ô không hợp lệ').max(255, 'Ô không hợp lệ'),
    value: z.number('Số không hợp lệ').int('Số không hợp lệ').min(1, 'Số không hợp lệ').max(16, 'Số không hợp lệ'),
});

/** Ván xếp hạng của người đã đăng nhập. Khách chơi hoàn toàn ở client. */
const router = express.Router();
router.use(requireAuth);

router.post('/start', validate(startSchema), async (req, res) => { res.json(await startGame(req.user._id, req.body)); });
router.post('/:gameId/fill', validate(fillSchema), async (req, res) => { res.json(await fillCell(req.user._id, req.params.gameId, req.body)); });

export default router;
