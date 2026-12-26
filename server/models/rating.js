import mongoose from 'mongoose';

/** Điểm hiện tại và tổng kết của mỗi người ở mỗi hàng đợi. Chưa có bản ghi nghĩa là chưa chơi ván nào. */
const ratingSchema = new mongoose.Schema({
    player: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    pool: { type: String, required: true },
    rating: { type: Number, required: true },
    peak: { type: Number },
    games: { type: Number, default: 0 },
    wins: { type: Number, default: 0 },
    losses: { type: Number, default: 0 },
    draws: { type: Number, default: 0 },
    // Trận được tính gần nhất và điểm ngay trước đó, để tính lại cùng một trận không cộng hai lần
    lastMatch: { type: String },
    lastRating: { type: Number },
    ratedAt: { type: Date },
    // Ban quản trị đặt lại điểm lúc này: các trận trước đó không còn được tính
    resetAt: { type: Date },
});

ratingSchema.index({ player: 1, pool: 1 }, { unique: true });
ratingSchema.index({ pool: 1, rating: -1, ratedAt: 1 });

export default mongoose.model('Rating', ratingSchema);
