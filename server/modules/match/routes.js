import express from 'express';
import { AppError } from '../../shared/errors.js';
import { requireAuth } from '../iam/index.js';
import { POOLS } from '../matchmaking/index.js';
import { getSummary } from './history.js';

const router = express.Router();

router.get('/:pool/summary', requireAuth, async (req, res) => {
    const { pool } = req.params;
    if (!Object.hasOwn(POOLS, pool)) throw new AppError(404, 'POOL_NOT_FOUND', 'Không có thể loại này');
    res.json(await getSummary(req.user._id, pool));
});

export default router;
