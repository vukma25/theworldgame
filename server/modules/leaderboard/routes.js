import express from 'express';
import { AppError } from '../../shared/errors.js';
import { requireAuth } from '../iam/index.js';
import { findBoard, listBoards } from './boards.js';
import { getPersonalBest, getTop } from './service.js';

const TOP_LIMIT = 50;
const router = express.Router();

router.get('/', requireAuth, (req, res) => { res.json({ games: listBoards() }); });

router.get('/:board', requireAuth, async (req, res) => {
    const { board } = req.params;
    if (!findBoard(board)) throw new AppError(404, 'BOARD_NOT_FOUND', 'Không có bảng xếp hạng này');
    const [top, me] = await Promise.all([getTop(board, TOP_LIMIT), getPersonalBest(board, req.user._id)]);
    res.json({ ...top, me });
});

export default router;
