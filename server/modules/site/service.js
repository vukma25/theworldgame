import Announcement from '../../models/announcement.js';
import ClosedGame from '../../models/closedGame.js';
import SiteTheme from '../../models/siteTheme.js';
import Socs from '../../services/socketService.js';
import { AppError } from '../../shared/errors.js';
import { GAME_KEYS, gameName } from '../../shared/gameText.js';

/** Mọi game bật tắt được, tên trùng với đường dẫn trang chơi. */
export const GAME_NAMES = Object.freeze(Object.fromEntries(GAME_KEYS.map((key) => [key, gameName(key)])));

export const liveFilter = () => ({ $or: [{ endsAt: null }, { endsAt: { $gt: new Date() } }] });

/** Những gì mọi người cần biết về trang lúc này. Không kèm tên người đăng. */
export const getSite = async () => {
    const [announcements, closed, current] = await Promise.all([
        Announcement.find(liveFilter()).sort({ _id: -1 }).select('content level endsAt').lean(),
        ClosedGame.find().select('message').lean(),
        SiteTheme.findById('current').select('theme').lean(),
    ]);
    return {
        announcements,
        closedGames: Object.fromEntries(closed.map(({ _id, message }) => [_id, message])),
        theme: current?.theme ?? null,
    };
};

/** Gửi trạng thái mới tới mọi người đang mở trang. */
export const broadcastSite = async () => Socs.emitToAll('site:changed', await getSite());

/** Chặn mở ván mới. Ván đang chơi dở vẫn được chơi nốt. */
export const assertOpen = async (game) => {
    const closed = await ClosedGame.findById(game).lean();
    if (closed) throw new AppError(503, 'GAME_CLOSED', `${GAME_NAMES[game]} đang tạm đóng.${closed.message ? ` ${closed.message}` : ''}`);
};
