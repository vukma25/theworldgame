import express from 'express';
import { z } from 'zod';
import { validate } from '../../shared/validate.js';
import { requireAuth } from '../iam/index.js';
import { LENGTHS, MAX_GUESSES } from './engine.js';
import { guess, startGame } from './service.js';

const startSchema = z.object({
    length: z.literal([...LENGTHS], 'Độ dài từ không hợp lệ'),
    abandon: z.string('Ván không hợp lệ').max(64, 'Ván không hợp lệ').optional(),
});
const guessSchema = z.object({
    word: z.string('Từ không hợp lệ').toLowerCase().regex(/^[a-z]{4,8}$/, 'Từ không hợp lệ'),
    row: z.number('Lượt đoán không hợp lệ').int('Lượt đoán không hợp lệ').min(0, 'Lượt đoán không hợp lệ').max(MAX_GUESSES - 1, 'Lượt đoán không hợp lệ'),
});

/** Ván xếp hạng của người đã đăng nhập. Khách chơi hoàn toàn ở client. */
const router = express.Router();
router.use(requireAuth);

router.post('/start', validate(startSchema), async (req, res) => { res.json(await startGame(req.user._id, req.body)); });
router.post('/:gameId/guess', validate(guessSchema), async (req, res) => { res.json(await guess(req.user._id, req.params.gameId, req.body)); });

export default router;
