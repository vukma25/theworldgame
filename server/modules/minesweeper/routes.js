import express from 'express';
import { z } from 'zod';
import { validate } from '../../shared/validate.js';
import { requireAuth } from '../iam/index.js';
import { getStatistics } from '../leaderboard/index.js';
import { LEVELS } from './engine.js';
import { checkFlags, giveUp, openCell, startGame } from './service.js';

const cell = z.number('Ô không hợp lệ').int('Ô không hợp lệ').min(0, 'Ô không hợp lệ').max(624, 'Ô không hợp lệ');
const startSchema = z.object({ difficulty: z.enum(Object.keys(LEVELS), 'Độ khó không hợp lệ') });
const openSchema = z.object({ index: cell });
const flagsSchema = z.object({ flags: z.array(cell, 'Danh sách cờ không hợp lệ').max(100, 'Danh sách cờ không hợp lệ') });

/** Ván xếp hạng của người đã đăng nhập. Khách và chế độ Custom chơi hoàn toàn ở client, không gọi tới đây. */
const router = express.Router();
router.use(requireAuth);

router.get('/statistic', async (req, res) => { res.json({ statistics: await getStatistics(req.user._id, 'minesweeper') }); });
router.post('/start', validate(startSchema), async (req, res) => { res.json(await startGame(req.user._id, req.body.difficulty)); });
router.post('/:gameId/open', validate(openSchema), async (req, res) => { res.json(await openCell(req.user._id, req.params.gameId, req.body.index)); });
router.post('/:gameId/flags', validate(flagsSchema), async (req, res) => { res.json(await checkFlags(req.user._id, req.params.gameId, req.body.flags)); });
router.post('/:gameId/give-up', async (req, res) => { res.json(await giveUp(req.user._id, req.params.gameId)); });

export default router;
