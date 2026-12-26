import GameResult from '../../models/gameResult.js';
import Match from '../../models/match.js';
import Session from '../../models/session.js';
import User from '../../models/user.js';
import Socs from '../../services/socketService.js';
import { countPlaying } from '../match/index.js';
import { GAME_NAMES } from '../site/index.js';
import { countOpen } from './reports.js';

const DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;
// Việt Nam không đổi giờ theo mùa nên cộng thẳng được
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const TIME_ZONE = '+07:00';

const dayOf = (time) => new Date(time + VN_OFFSET_MS).toISOString().slice(0, 10);
const startOfDay = (day) => new Date(`${day}T00:00:00${TIME_ZONE}`);

/** Đếm theo ngày Việt Nam. `group` thêm cách chia thứ hai. */
const countByDay = (Model, field, since, group) => Model.aggregate([
    { $match: { [field]: { $gte: since } } },
    { $group: { _id: { day: { $dateToString: { date: `$${field}`, format: '%Y-%m-%d', timezone: TIME_ZONE } }, ...(group && { game: group }) }, count: { $sum: 1 } } },
]);
const gameOf = (field) => ({ $arrayElemAt: [{ $split: [`$${field}`, ':'] }, 0] });
const sum = (rows) => rows.reduce((total, { count }) => total + count, 0);

export const getOverview = async (viewer, now = Date.now()) => {
    const days = Array.from({ length: DAYS }, (_, i) => dayOf(now - (DAYS - 1 - i) * DAY_MS));
    const since = startOfDay(days[0]);
    const today = days.at(-1);
    const week = days.slice(-7);
    const [users, activeToday, banned, muted, openReports, playing, signUps, solo, online] = await Promise.all([
        User.estimatedDocumentCount(),
        Session.distinct('userId', { rotatedAt: { $gte: startOfDay(today) } }),
        User.countDocuments({ isBanned: true }),
        User.countDocuments({ 'mute.until': { $gt: new Date(now) } }),
        countOpen(viewer),
        countPlaying(),
        countByDay(User, 'createdAt', since),
        countByDay(GameResult, 'playedAt', since, gameOf('board')),
        countByDay(Match, 'endedAt', since, gameOf('pool')),
    ]);
    const played = [...solo, ...online];
    return {
        now: { online: Socs.countOnline(), playing, openReports, banned, muted },
        users: { total: users, activeToday: activeToday.length },
        days: days.map((day) => ({
            day,
            signUps: sum(signUps.filter(({ _id }) => _id.day === day)),
            games: sum(played.filter(({ _id }) => _id.day === day)),
        })),
        // 7 ngày gần nhất, game không ai chơi cũng hiện để biết. Tank Battle không gửi gì về server
        byGame: Object.entries(GAME_NAMES).filter(([game]) => game !== 'tank-battle').map(([game, name]) => ({
            game, name, count: sum(played.filter(({ _id }) => _id.game === game && week.includes(_id.day))),
        })).sort((a, b) => b.count - a.count),
    };
};
