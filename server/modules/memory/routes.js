import express from 'express';
import { z } from 'zod';
import { validate } from '../../shared/validate.js';
import { requireAuth } from '../iam/index.js';
import { CARD_COUNTS, flipCard, giveUp, startGame } from './service.js';

const startSchema = z.object({ cards: z.literal([...CARD_COUNTS], 'Cỡ bàn không hợp lệ') });
const flipSchema = z.object({
    index: z.number('Thẻ không hợp lệ').int('Thẻ không hợp lệ').min(0, 'Thẻ không hợp lệ').max(35, 'Thẻ không hợp lệ'),
    step: z.number('Lượt không hợp lệ').int('Lượt không hợp lệ').min(0, 'Lượt không hợp lệ'),
});

/** Ván xếp hạng của người đã đăng nhập. Khách và các cỡ bàn nhỏ chơi hoàn toàn ở client. */
const router = express.Router();
router.use(requireAuth);

router.post('/start', validate(startSchema), async (req, res) => { res.json(await startGame(req.user._id, req.body.cards)); });
router.post('/:gameId/flip', validate(flipSchema), async (req, res) => { res.json(await flipCard(req.user._id, req.params.gameId, req.body)); });
router.post('/:gameId/give-up', async (req, res) => { res.json(await giveUp(req.user._id, req.params.gameId)); });

export default router;
