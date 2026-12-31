import Game from '../../models/game.js';
import User from '../../models/user.js';
import { inVietnamese } from '../../shared/gameText.js';
import { foldText } from '../../shared/userInput.js';
import { searchFields } from './keys.js';

const startsWith = (text) => ({ $regex: `^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}` });

/** Mọi từ đều nằm đâu đó trong tên. `text` đã qua foldText. */
export const nameFilter = (text) => ({ $and: text.split(' ').map((word) => ({ searchKeys: startsWith(word) })) });

const rankUser = ({ searchName, isFriend }, text) => {
    if (searchName === ` ${text}`) return 0;
    if (isFriend) return 1;
    if (searchName.startsWith(` ${text}`)) return 2;
    return searchName.includes(` ${text}`) ? 3 : 4;
};

/** Trùng hẳn tên → bạn bè → tên bắt đầu bằng từ khóa → một từ trong tên → nằm đâu đó trong tên. */
export const searchUsers = async (viewer, query, limit) => {
    const text = foldText(query);
    if (!text) return { users: [], hasMore: false };

    const anywhere = nameFilter(text);
    const friends = new Set((viewer.friends ?? []).map(String));
    // Ẩn cả hai chiều. Muốn bỏ chặn thì vào danh sách đã chặn trong Cài đặt.
    const hidden = { isBanned: { $ne: true }, blackList: { $ne: viewer._id }, $nor: [{ _id: { $in: viewer.blackList ?? [] } }] };
    const find = (filter) => User.find({ ...filter, ...hidden })
        .select('_id username avatar frame bio +searchName').limit(limit + 1).lean();

    // Mỗi mức lấy riêng và có giới hạn, để kết quả khớp tốt không bị đẩy ra ngoài khi quá nhiều người trùng.
    const found = await Promise.all([
        friends.size ? find({ _id: { $in: viewer.friends }, ...anywhere }) : [],
        find({ searchName: startsWith(` ${text}`) }).sort({ searchName: 1 }),
        find({ searchKeys: startsWith(` ${text}`) }),
        find(anywhere),
    ]);

    const byId = new Map(found.flat().map((user) => [String(user._id), { ...user, isFriend: friends.has(String(user._id)) }]));
    const users = [...byId.values()].sort((a, b) => (
        rankUser(a, text) - rankUser(b, text) || a.searchName.localeCompare(b.searchName)
    ));
    return {
        users: users.slice(0, limit).map(({ _id, username, avatar, frame, bio, isFriend }) => ({ _id, username, avatar, frame, bio, isFriend })),
        hasMore: users.length > limit,
    };
};

const rankGame = (game, text) => {
    const name = foldText(game.name);
    if (name.startsWith(text)) return 0;
    // "tank battle" và "tankbattle" là một
    if (name.includes(text) || name.replaceAll(' ', '').includes(text.replaceAll(' ', ''))) return 1;
    if ([game.category, ...game.tags].some((label) => foldText(label).includes(text))) return 2;
    return foldText(game.description).includes(text) ? 3 : null;
};

/** Danh mục game chỉ vài chục mục nên lọc trong bộ nhớ, tìm được cả theo thể loại, nhãn và mô tả. */
export const searchGames = async (query, limit) => {
    const text = foldText(query);
    if (!text) return [];
    const games = await Game.find().select('_id name description source category tags route').lean();
    return games
        .map((original) => {
            const game = inVietnamese(original);
            // Tìm được bằng cả tên tiếng Việt lẫn chữ gốc trong database: "cờ vua" và "chess"
            const ranks = [game, original].map((item) => rankGame(item, text)).filter((rank) => rank !== null);
            return { game, rank: Math.min(...ranks) };
        })
        .filter(({ rank }) => rank !== Infinity)
        .sort((a, b) => a.rank - b.rank || a.game.name.localeCompare(b.game.name))
        .slice(0, limit)
        .map(({ game }) => game);
};

/** Điền trường tìm kiếm cho tài khoản có từ trước tính năng này. Chạy lại bao nhiêu lần cũng được. */
export const backfillSearchFields = async () => {
    let batch = [];
    let total = 0;
    const flush = async () => {
        if (batch.length) await User.bulkWrite(batch, { ordered: false });
        total += batch.length;
        batch = [];
    };
    for await (const { _id, username } of User.find({ searchName: { $exists: false } }).select('username').lean().cursor()) {
        // Kèm username trong điều kiện: người đó vừa đổi tên thì không ghi đè bằng tên cũ.
        batch.push({ updateOne: { filter: { _id, username }, update: { $set: searchFields(username) } } });
        if (batch.length === 500) await flush();
    }
    await flush();
    return total;
};
