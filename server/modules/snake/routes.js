import express from 'express';
import { z } from 'zod';
import { validate } from '../../shared/validate.js';
import { requireAuth } from '../iam/index.js';
import { MODES } from './engine.js';
import { MAX_TICKS, MAX_TURNS, finishGame, startGame } from './service.js';

const startSchema = z.object({ mode: z.enum(MODES, 'Chế độ không hợp lệ') });
const finishSchema = z.object({
    turns: z.array(z.number('Ván không hợp lệ').int('Ván không hợp lệ').min(0, 'Ván không hợp lệ').max(MAX_TICKS * 4, 'Ván không hợp lệ'), 'Ván không hợp lệ')
        .max(MAX_TURNS, 'Ván quá dài'),
    ticks: z.number('Ván không hợp lệ').int('Ván không hợp lệ').min(1, 'Ván không hợp lệ').max(MAX_TICKS, 'Ván quá dài'),
});

/** Ván xếp hạng của người đã đăng nhập. Khách và cấu hình khác chuẩn chơi hoàn toàn ở client. */
const router = express.Router();
router.use(requireAuth);

router.post('/start', validate(startSchema), async (req, res) => { res.json(await startGame(req.user._id, req.body.mode)); });
router.post('/:gameId/finish', validate(finishSchema), async (req, res) => { res.json(await finishGame(req.user._id, req.params.gameId, req.body)); });

export default router;
