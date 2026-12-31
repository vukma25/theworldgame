import Announcement from '../../models/announcement.js';
import ClosedGame from '../../models/closedGame.js';
import SiteTheme from '../../models/siteTheme.js';
import { clearQueues } from '../matchmaking/index.js';
import { GAME_NAMES, THEMES, broadcastSite, liveFilter } from '../site/index.js';
import { AppError } from '../../shared/errors.js';
import { run } from './service.js';

const MAX_LIVE = 3;
const HISTORY = 20;
const HOUR = 60 * 60 * 1000;
const isLive = ({ endsAt }) => !endsAt || endsAt > new Date();

export const getSiteAdmin = async () => {
    const [announcements, closed, current] = await Promise.all([
        Announcement.find().sort({ _id: -1 }).limit(HISTORY).populate('by', 'username').lean(),
        ClosedGame.find().populate('by', 'username').lean(),
        SiteTheme.findById('current').populate('by', 'username').lean(),
    ]);
    return {
        themes: Object.entries(THEMES).map(([theme, name]) => ({ theme, name })),
        theme: current && { theme: current.theme, by: current.by, at: current.updatedAt },
        announcements: announcements.map((item) => ({ ...item, isLive: isLive(item) })),
        games: Object.entries(GAME_NAMES).map(([game, name]) => {
            const row = closed.find(({ _id }) => _id === game);
            return { game, name, closed: row ? { message: row.message, by: row.by, at: row.createdAt } : null };
        }),
    };
};

export const announce = async (actor, { content, level, hours }) => {
    if (await Announcement.countDocuments(liveFilter()) >= MAX_LIVE) {
        throw new AppError(409, 'CONFLICT', `Chỉ hiện tối đa ${MAX_LIVE} thông báo cùng lúc. Hãy gỡ bớt trước.`);
    }
    const endsAt = hours ? new Date(Date.now() + hours * HOUR) : null;
    await run(actor, 'announce', null, { reason: content, after: { level, until: endsAt } }, () => Announcement.create({ content, level, endsAt, by: actor.user._id }));
    await broadcastSite();
};

export const endAnnouncement = async (actor, id) => {
    const item = await Announcement.findById(id).lean();
    if (!item) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy thông báo');
    if (!isLive(item)) throw new AppError(409, 'CONFLICT', 'Thông báo này đã gỡ rồi');
    await run(actor, 'end_announcement', null, { reason: item.content }, () => Announcement.updateOne({ _id: id }, { endsAt: new Date() }));
    await broadcastSite();
};

/** Bật giao diện ngày lễ cho mọi người, null là về giao diện thường. */
export const changeTheme = async (actor, { theme }) => {
    const before = (await SiteTheme.findById('current').lean())?.theme ?? null;
    if (before === theme) throw new AppError(409, 'CONFLICT', theme ? 'Giao diện này đang bật rồi' : 'Trang đang dùng giao diện thường rồi');
    const reason = theme ? `Bật giao diện ${THEMES[theme]}` : `Tắt giao diện ${THEMES[before] ?? before}`;
    await run(actor, 'change_theme', null, { reason, before: { theme: before }, after: { theme } }, () => (theme
        ? SiteTheme.findByIdAndUpdate('current', { theme, by: actor.user._id }, { upsert: true })
        : SiteTheme.deleteOne({ _id: 'current' })));
    await broadcastSite();
};

const checkGame = (game) => {
    if (!Object.hasOwn(GAME_NAMES, game)) throw new AppError(404, 'NOT_FOUND', 'Không có trò chơi này');
};

export const closeGame = async (actor, game, { message, reason }) => {
    checkGame(game);
    await run(actor, 'close_game', null, { reason, after: { game } }, async () => {
        try {
            await ClosedGame.create({ _id: game, message, by: actor.user._id });
        } catch (error) {
            if (error.code === 11000) throw new AppError(409, 'CONFLICT', 'Trò chơi này đang đóng rồi');
            throw error;
        }
        await clearQueues(game);
    });
    await broadcastSite();
};

export const openGame = async (actor, game, { reason }) => {
    checkGame(game);
    await run(actor, 'open_game', null, { reason, after: { game } }, async () => {
        const { deletedCount } = await ClosedGame.deleteOne({ _id: game });
        if (!deletedCount) throw new AppError(409, 'CONFLICT', 'Trò chơi này đang mở rồi');
    });
    await broadcastSite();
};
