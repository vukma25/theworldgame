import GameResult from '../../models/gameResult.js';
import Match from '../../models/match.js';
import Rating from '../../models/rating.js';
import Report from '../../models/report.js';
import Sanction from '../../models/sanction.js';
import Session from '../../models/session.js';
import User from '../../models/user.js';
import { AppError } from '../../shared/errors.js';
import { VALID } from '../../shared/voidedField.js';
import { foldText } from '../../shared/userInput.js';
import { nameFilter } from '../search/index.js';
import { PAGE, RANK, can } from './constants.js';

const LIST_FIELDS = '_id username avatar email role isBanned ban mute createdAt';

const maskEmail = (email) => {
    const [name, domain] = email.split('@');
    return `${name.slice(0, 2)}***@${domain}`;
};

const isMuted = ({ mute }) => Boolean(mute?.until && mute.until > new Date());

const toRow = (user, viewer) => ({
    _id: user._id,
    username: user.username,
    avatar: user.avatar,
    email: user.email ? (can(viewer.role, 'email') ? user.email : maskEmail(user.email)) : null,
    role: user.role,
    createdAt: user.createdAt,
    ban: user.isBanned ? { until: user.ban?.until ?? null, reason: user.ban?.reason ?? '' } : null,
    mute: isMuted(user) ? { until: user.mute.until, reason: user.mute.reason } : null,
});

/** Tìm theo tên (gõ không dấu cũng được), hoặc đúng nguyên email, hoặc mã tài khoản. */
const searchFilter = (query) => {
    if (!query) return {};
    if (query.includes('@')) return { email: query.toLowerCase() };
    if (/^[a-f\d]{24}$/i.test(query)) return { _id: query };
    const text = foldText(query);
    return text ? nameFilter(text) : null;
};

export const listUsers = async (viewer, { q, role, status, before }) => {
    const search = searchFilter(q);
    if (!search) return { users: [], total: 0, hasMore: false };
    const filter = {
        $and: [search, {
            ...(role && { role }),
            ...(status === 'banned' && { isBanned: true }),
            ...(status === 'muted' && { 'mute.until': { $gt: new Date() } }),
        }],
    };
    const [rows, total] = await Promise.all([
        User.find(before ? { $and: [...filter.$and, { _id: { $lt: before } }] } : filter)
            .select(LIST_FIELDS).sort({ _id: -1 }).limit(PAGE + 1).lean(),
        User.countDocuments(filter),
    ]);
    return { users: rows.slice(0, PAGE).map((user) => toRow(user, viewer)), total, hasMore: rows.length > PAGE };
};

export const loadUser = async (id) => {
    const user = await User.findById(id);
    if (!user) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy người dùng');
    return user;
};

/** Thao tác người xem được làm với tài khoản này; giao diện chỉ việc hiện đúng những nút đó. */
const allowedActions = (viewer, user) => {
    if (RANK[viewer.role] <= RANK[user.role]) return [];
    const isForever = user.isBanned && !user.ban?.until;
    return [
        can(viewer.role, 'revoke_sessions') && 'revoke_sessions',
        can(viewer.role, 'warn') && 'warn',
        can(viewer.role, 'mute') && (isMuted(user) ? 'unmute' : 'mute'),
        can(viewer.role, isForever ? 'ban_forever' : 'ban') && (user.isBanned ? 'unban' : 'ban'),
        can(viewer.role, 'ban_forever') && !user.isBanned && 'ban_forever',
        can(viewer.role, 'role') && !user.isBanned && 'role',
    ].filter(Boolean);
};

export const getUser = async (viewer, id) => {
    const user = await loadUser(id);
    const [sanctions, sessions, games, matches, ratings, violations] = await Promise.all([
        Sanction.find({ user: id }).sort({ createdAt: -1 }).limit(50)
            .populate('by', 'username').populate('liftedBy', 'username').lean(),
        Session.find({ userId: id }).sort({ rotatedAt: -1 }).limit(20).select('userAgent createdAt rotatedAt').lean(),
        GameResult.countDocuments({ player: id, ...VALID }),
        Match.countDocuments({ players: id, ...VALID }),
        Rating.find({ player: id, games: { $gt: 0 } }).select('pool rating games -_id').lean(),
        Report.countDocuments({ target: id, outcome: 'violation' }),
    ]);
    return {
        user: {
            ...toRow(user, viewer),
            bio: user.bio ?? '',
            emailVerified: Boolean(user.emailVerifiedAt),
            totpEnabled: Boolean(user.security.totpEnabled),
            providers: ['google', 'facebook'].filter((name) => user.oauth?.[`${name}Id`]),
            friends: user.friends.length,
        },
        sanctions,
        sessions,
        stats: { games, matches, ratings, violations },
        actions: allowedActions(viewer, user),
    };
};
