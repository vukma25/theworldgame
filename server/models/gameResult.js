import mongoose from 'mongoose';
import { voidedField } from '../shared/voidedField.js';

/** Lịch sử ván đã xong của người đăng nhập: chỉ thêm, không xóa. Là dữ liệu gốc của leaderboard. */
const gameResultSchema = new mongoose.Schema({
    // Mỗi ván chỉ được ghi một lần, gửi lại bao nhiêu lần cũng vậy.
    gameId: { type: String, required: true, unique: true },
    board: { type: String, required: true },
    player: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['win', 'lose', 'draw'], required: true },
    stats: { type: mongoose.Schema.Types.Mixed, required: true },
    playedAt: { type: Date, required: true },
    voided: voidedField,
}, { collection: 'game_results' });

gameResultSchema.index({ player: 1, board: 1, playedAt: -1 });
gameResultSchema.index({ playedAt: -1 });

export default mongoose.model('GameResult', gameResultSchema);
