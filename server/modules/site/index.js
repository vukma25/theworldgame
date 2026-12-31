import express from 'express';
import { assertOpen, getSite } from './service.js';

export { GAME_NAMES, assertOpen, broadcastSite, liveFilter } from './service.js';
export { THEMES } from './themes.js';

export const siteRouter = express.Router();
siteRouter.get('/', async (req, res) => { res.json(await getSite()); });

/** Gắn trước router của các game chơi đơn. */
export const requireOpenGame = async (req, res, next) => {
    await assertOpen(req.params.game);
    next();
};
