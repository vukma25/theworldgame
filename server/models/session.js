import mongoose from 'mongoose';

/** Một thiết bị đã đăng nhập. Chỉ lưu mã băm của refresh token, không lưu token. */
const sessionSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true },
    previousTokenHash: { type: String, default: null },
    rotatedAt: { type: Date, default: Date.now },
    expireAt: { type: Date, required: true },
    absoluteExpireAt: { type: Date, required: true },
    ip: { type: String, default: null },
    userAgent: { type: String, default: null, maxLength: 300 },
}, { timestamps: true, collection: 'auth_sessions' });

sessionSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('Session', sessionSchema);
