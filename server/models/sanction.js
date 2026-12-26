import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

/** Lịch sử xử lý vi phạm của một người. Đang có hiệu lực hay không thì xem `isBanned`, `ban`, `mute` ở users. */
const sanctionSchema = new mongoose.Schema({
    user: { type: ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['warn', 'mute', 'ban'], required: true },
    reason: { type: String, required: true, maxLength: 500 },
    // null: vĩnh viễn (khóa), hoặc không có thời hạn (cảnh cáo)
    expiresAt: { type: Date, default: null },
    by: { type: ObjectId, ref: 'User', required: true },
    liftedAt: { type: Date, default: null },
    liftedBy: { type: ObjectId, ref: 'User', default: null },
    liftReason: { type: String, maxLength: 500 },
}, { timestamps: true });

sanctionSchema.index({ user: 1, createdAt: -1 });

export default mongoose.model('Sanction', sanctionSchema);
