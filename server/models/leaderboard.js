import mongoose from 'mongoose';

/** Kỷ lục tốt nhất của mỗi người trên mỗi bảng. Dựng lại được từ game_results. */
const leaderboardSchema = new mongoose.Schema({
    // "<game>:<bảng con>", ví dụ "minesweeper:hard". Danh sách ở modules/leaderboard/boards.js
    board: { type: String, required: true },
    player: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Lớn hơn luôn là tốt hơn, nhờ vậy mọi game dùng chung một index và một cách sắp xếp.
    score: { type: Number, required: true },
    tiebreak: { type: Number, default: 0 },
    // Số liệu gốc để hiển thị, khác nhau tùy game.
    stats: { type: mongoose.Schema.Types.Mixed, required: true },
    gameId: { type: String, required: true },
    achievedAt: { type: Date, required: true },
});

// Partial: bản ghi kiểu cũ (chưa chạy migrate:leaderboard) không có board, không được làm hỏng index.
leaderboardSchema.index({ board: 1, player: 1 }, { unique: true, partialFilterExpression: { board: { $type: 'string' } } });
leaderboardSchema.index({ board: 1, score: -1, tiebreak: -1, achievedAt: 1 });

export default mongoose.model('Leaderboard', leaderboardSchema);
