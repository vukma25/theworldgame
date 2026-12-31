import express from 'express';
import { z } from 'zod';
import User from '../../models/user.js';
import { AppError } from '../../shared/errors.js';
import { byUser, rateLimit } from '../../shared/rateLimit.js';
import { validate } from '../../shared/validate.js';
import { requireAuth } from '../iam/index.js';
import { DAILY_LIMIT, REWARDS, WALLET_FIELDS, pushWallet, walletOf } from './coins.js';
import { FRAMES } from './items.js';

const SHOP_LIMIT = { name: 'shop-user', limit: 60, windowSec: 60 };
const frameId = z.enum(Object.keys(FRAMES), 'Không có khung này');

const router = express.Router();
router.use(requireAuth);

const reply = (res, user) => {
    pushWallet(user);
    res.json(walletOf(user));
};

router.get('/', async (req, res) => {
    const user = await User.findById(req.user._id).select(WALLET_FIELDS).lean();
    res.json({ items: Object.entries(FRAMES).map(([id, item]) => ({ id, ...item })), rewards: REWARDS, dailyLimit: DAILY_LIMIT, wallet: walletOf(user) });
});

/** Trừ xu và trao khung trong cùng một lệnh ghi: bấm hai lần hay mua từ hai tab cũng chỉ mất tiền một lần. */
router.post('/frames/buy', rateLimit({ ...SHOP_LIMIT, by: byUser }), validate(z.object({ id: frameId })), async (req, res) => {
    const { id } = req.body;
    const { price } = FRAMES[id];
    const user = await User.findOneAndUpdate(
        { _id: req.user._id, coins: { $gte: price }, frames: { $ne: id } },
        { $inc: { coins: -price }, $push: { frames: id } },
        { returnDocument: 'after' },
    ).select(WALLET_FIELDS).lean();
    if (!user) {
        const isOwned = await User.exists({ _id: req.user._id, frames: id });
        throw isOwned ? new AppError(409, 'OWNED', 'Bạn đã có khung này rồi') : new AppError(409, 'NOT_ENOUGH_COINS', 'Bạn chưa đủ xu');
    }
    reply(res, user);
});

/** Đeo một khung đã mua, null là tháo ra. */
router.post('/frames/wear', rateLimit({ ...SHOP_LIMIT, by: byUser }), validate(z.object({ id: frameId.nullable() })), async (req, res) => {
    const { id } = req.body;
    const user = await User.findOneAndUpdate({ _id: req.user._id, ...(id && { frames: id }) }, { $set: { frame: id } }, { returnDocument: 'after' })
        .select(WALLET_FIELDS).lean();
    if (!user) throw new AppError(403, 'NOT_OWNED', 'Bạn chưa có khung này');
    reply(res, user);
});

export default router;
