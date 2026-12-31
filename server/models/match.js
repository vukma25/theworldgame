import mongoose from 'mongoose';
import { voidedField } from '../shared/voidedField.js';

/**
 * Trận online đã xong: chỉ thêm, không xóa. Lưu dãy nước đi thay cho hình cờ cuối, vì từ dãy này dựng lại được
 * cả hình cờ cuối lẫn từng bước, mà mỗi nước chỉ là một số (caro) hoặc vài chữ như "e2e4" (cờ vua).
 */
const matchSchema = new mongoose.Schema({
    _id: { type: String },
    pool: { type: String, required: true },
    // Người đi trước đứng đầu. Mọi mảng hai phần tử bên dưới theo cùng thứ tự này
    players: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],
    ratings: [{ before: { type: Number, required: true }, after: { type: Number, required: true }, _id: false }],
    // Vị trí trong `players`, null là hòa
    winner: { type: Number, enum: [0, 1, null], default: null },
    reason: {
        type: String, required: true,
        enum: ['resign', 'timeout', 'left', 'agreed', 'line', 'full', 'score', 'time', 'checkmate', 'stalemate', 'material', 'repetition', 'fifty'],
    },
    moves: [{ type: mongoose.Schema.Types.Mixed }],
    // Cờ vua: thời gian còn lại của mỗi bên (mili giây)
    left: { type: [Number], default: undefined },
    // Đấu xe tăng: số lần hạ được đối thủ của mỗi bên
    scores: { type: [Number], default: undefined },
    startedAt: { type: Date, required: true },
    endedAt: { type: Date, required: true },
    voided: voidedField,
}, { collection: 'matches' });

matchSchema.index({ players: 1, pool: 1, endedAt: -1 });
matchSchema.index({ endedAt: -1 });

export default mongoose.model('Match', matchSchema);
