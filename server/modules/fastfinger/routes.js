import express from 'express';
import { z } from 'zod';
import { validate } from '../../shared/validate.js';
import { WORD_COUNTS } from '../../shared/words/typing.js';
import { requireAuth } from '../iam/index.js';
import { finishGame, startGame } from './service.js';

const startSchema = z.object({
    duration: z.literal(Object.keys(WORD_COUNTS).map(Number), 'Thời gian không hợp lệ'),
    useUpper: z.boolean('Tùy chọn không hợp lệ').default(false),
    useMarkAndArticle: z.boolean('Tùy chọn không hợp lệ').default(false),
});
const finishSchema = z.object({
    words: z.array(z.string('Bài gõ không hợp lệ').max(64, 'Bài gõ không hợp lệ'), 'Bài gõ không hợp lệ').max(150, 'Bài gõ không hợp lệ'),
});

/** Bài gõ xếp hạng của người đã đăng nhập. Khách và bài gõ lại đoạn cũ chơi hoàn toàn ở client. */
const router = express.Router();
router.use(requireAuth);

router.post('/start', validate(startSchema), async (req, res) => { res.json(await startGame(req.user._id, req.body)); });
router.post('/:gameId/finish', validate(finishSchema), async (req, res) => { res.json(await finishGame(req.user._id, req.params.gameId, req.body.words)); });

export default router;
