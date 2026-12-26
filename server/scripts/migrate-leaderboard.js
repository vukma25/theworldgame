/**
 * Chuyển kỷ lục và lịch sử dò mìn sang cấu trúc leaderboard mới.
 *   npm run migrate:leaderboard            chỉ kiểm tra, không ghi gì
 *   npm run migrate:leaderboard -- --apply thực hiện
 * Chạy lại nhiều lần đều an toàn. Collection "minesweepers" cũ được giữ nguyên.
 */
import mongoose from 'mongoose';
import { pathToFileURL } from 'url';
import { getMongoUri } from '../config/env.js';
import GameResult from '../models/gameResult.js';
import Leaderboard from '../models/leaderboard.js';
import { LEVELS } from '../modules/minesweeper/engine.js';
import { recordResult } from '../modules/leaderboard/index.js';

export const LEGACY_BOARD_FILTER = { board: { $exists: false } };

const isValid = ({ difficulty, status, time }) => (
    Object.hasOwn(LEVELS, difficulty) && ['win', 'lose'].includes(status) && Number.isFinite(time) && time >= 0
);

/** Đọc dữ liệu cũ thành danh sách ván theo cấu trúc mới. */
const collect = async (db) => {
    const results = [];
    let skipped = 0;
    const add = (row, player, gameId, playedAt) => {
        if (!player || !isValid(row)) {
            skipped += 1;
            return;
        }
        results.push({
            board: `minesweeper:${row.difficulty}`, player, status: row.status, gameId, playedAt: playedAt ?? new Date(0),
            // Dữ liệu cũ chỉ chính xác tới giây.
            stats: { timeMs: row.time * 1000 },
        });
    };

    for await (const { _id, player, listResults = [], updatedAt } of db.collection('minesweepers').find()) {
        listResults.forEach((row, index) => add(row, player, `legacy:history:${_id}:${index}`, updatedAt));
    }

    const seen = new Set(results.filter(({ status }) => status === 'win').map(({ board, player, stats }) => `${board}|${player}|${stats.timeMs}`));
    for await (const { _id, game, difficulty, player, stats, updatedAt } of db.collection('leaderboards').find(LEGACY_BOARD_FILTER)) {
        if (game !== 'minesweeper') {
            skipped += 1;
            continue;
        }
        // Ván lập kỷ lục thường đã nằm trong lịch sử, thêm lần nữa sẽ đếm thừa một trận thắng.
        if (seen.has(`minesweeper:${difficulty}|${player}|${stats?.time * 1000}`)) continue;
        add({ difficulty, status: 'win', time: stats?.time }, player, `legacy:record:${_id}`, updatedAt);
    }
    return { results, skipped };
};

export const migrate = async (db, { apply = false, log = console.log } = {}) => {
    const { results, skipped } = await collect(db);

    const best = new Map();
    for (const row of results.filter(({ status }) => status === 'win')) {
        const key = `${row.board}|${row.player}`;
        if (!(best.get(key)?.stats.timeMs <= row.stats.timeMs)) best.set(key, row);
    }
    [...best.values()]
        .sort((a, b) => a.board.localeCompare(b.board) || a.stats.timeMs - b.stats.timeMs)
        .forEach(({ board, player, stats }) => log(`  ${board}  người chơi ${player}  ${stats.timeMs / 1000} giây`));

    if (apply) {
        await Promise.all([GameResult.createIndexes(), Leaderboard.createIndexes()]);
        for (const row of results) await recordResult(row);
        // Xóa sau cùng: hỏng giữa chừng thì chạy lại vẫn còn đủ dữ liệu gốc. Bản ghi không đọc được thì để nguyên.
        await db.collection('leaderboards').deleteMany({
            ...LEGACY_BOARD_FILTER, game: 'minesweeper', difficulty: { $in: Object.keys(LEVELS) }, 'stats.time': { $gte: 0 },
        });
    }
    log(`${apply ? 'Đã' : 'Sẽ'} chuyển ${results.length} ván, ${best.size} kỷ lục. Bỏ qua ${skipped} bản ghi không đọc được.`);
    return { results: results.length, records: best.size, skipped };
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const apply = process.argv.includes('--apply');
    await import('../config/database.js').then(({ configureDns }) => configureDns());
    await mongoose.connect(getMongoUri(), { family: 4, autoIndex: false });
    try {
        console.log(`Database: ${mongoose.connection.host}/${mongoose.connection.name}${apply ? '' : ' (chỉ kiểm tra)'}`);
        await migrate(mongoose.connection.db, { apply });
        if (!apply) console.log('Chưa ghi gì. Thêm --apply để thực hiện.');
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
}
