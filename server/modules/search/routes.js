import express from 'express';
import { z } from 'zod';
import { AppError } from '../../shared/errors.js';
import { rateLimit } from '../../shared/rateLimit.js';
import { optionalAuth } from '../iam/index.js';
import { searchGames, searchUsers } from './service.js';

const querySchema = z.object({
    q: z.string('Vui lòng nhập từ khóa').trim().min(1, 'Vui lòng nhập từ khóa').max(60, 'Từ khóa tối đa 60 ký tự'),
    limit: z.coerce.number('Giới hạn không hợp lệ').int('Giới hạn không hợp lệ').min(1, 'Giới hạn không hợp lệ').max(50, 'Giới hạn không hợp lệ').default(5),
});

const router = express.Router();

/** Khách tìm được game. Tìm người chơi cần đăng nhập, giống như xem hồ sơ. */
router.get('/', rateLimit({ name: 'search-ip', limit: 120, windowSec: 60, failOpen: true }), optionalAuth, async (req, res) => {
    const { success, data, error } = querySchema.safeParse(req.query);
    if (!success) throw new AppError(400, 'VALIDATION', error.issues[0].message);

    const [{ users, hasMore }, games] = await Promise.all([
        req.user ? searchUsers(req.user, data.q, data.limit) : { users: [], hasMore: false },
        searchGames(data.q, data.limit),
    ]);
    res.json({ users, hasMoreUsers: hasMore, games });
});

export default router;
