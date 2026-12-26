import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

/** Thông báo chung hiện trên đầu trang cho mọi người, kể cả khách. */
const announcementSchema = new mongoose.Schema({
    content: { type: String, required: true, maxLength: 300 },
    level: { type: String, enum: ['info', 'warning'], default: 'info' },
    // null là hiện cho tới khi có người gỡ
    endsAt: { type: Date, default: null },
    by: { type: ObjectId, ref: 'User', required: true },
}, { timestamps: true });

announcementSchema.index({ endsAt: 1 });

export default mongoose.model('Announcement', announcementSchema);
