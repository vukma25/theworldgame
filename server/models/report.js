import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

export const REPORT_CATEGORIES = Object.freeze(['spam', 'harassment', 'hate', 'sexual', 'scam', 'cheating', 'impersonation', 'other']);

/**
 * Một vụ việc: nhiều người cùng báo một tin (hoặc một hồ sơ) thì gom vào một vụ đang mở.
 * `evidence` là bản sao lúc có người báo đầu tiên, nên người vi phạm sửa hay xóa tin sau đó cũng không mất bằng chứng.
 */
const reportSchema = new mongoose.Schema({
    // "message:<id>" hoặc "user:<id>"
    subject: { type: String, required: true },
    kind: { type: String, enum: ['message', 'user'], required: true },
    target: { type: ObjectId, ref: 'User', required: true },
    evidence: { type: mongoose.Schema.Types.Mixed, required: true },
    reports: [{
        by: { type: ObjectId, ref: 'User', required: true },
        category: { type: String, enum: REPORT_CATEGORIES, required: true },
        detail: { type: String, maxLength: 500 },
        at: { type: Date, required: true },
        _id: false,
    }],
    status: { type: String, enum: ['open', 'closed'], default: 'open' },
    outcome: { type: String, enum: ['violation', 'dismissed'] },
    note: { type: String, maxLength: 500 },
    actions: { type: [String], default: undefined },
    closedBy: { type: ObjectId, ref: 'User' },
    closedAt: { type: Date },
    // Bằng chứng có thể là tin nhắn riêng tư nên không giữ mãi
    purgeAt: { type: Date },
}, { timestamps: true });

reportSchema.index({ subject: 1 }, { unique: true, partialFilterExpression: { status: 'open' } });
reportSchema.index({ status: 1, _id: 1 });
reportSchema.index({ target: 1, _id: -1 });
reportSchema.index({ 'evidence.conversationId': 1 }, { partialFilterExpression: { status: 'open' } });
reportSchema.index({ purgeAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('Report', reportSchema);
