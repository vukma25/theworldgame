import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

/**
 * Nhật ký thao tác quản trị. Ghi trước khi thao tác chạy, xong thì chỉ đổi `status`,
 * nên không có thao tác nào lọt mà không để lại dấu vết. Không API nào sửa hay xóa được.
 */
const auditLogSchema = new mongoose.Schema({
    // null: chạy bằng lệnh trên server
    actor: { type: ObjectId, ref: 'User', default: null },
    actorRole: { type: String, required: true },
    action: { type: String, required: true },
    // null: thao tác trên cả trang, không nhắm vào ai
    target: { type: ObjectId, ref: 'User', default: null },
    reason: { type: String, required: true, maxLength: 500 },
    before: { type: mongoose.Schema.Types.Mixed },
    after: { type: mongoose.Schema.Types.Mixed },
    ip: { type: String, default: null },
    status: { type: String, enum: ['started', 'done', 'failed'], default: 'started' },
}, { timestamps: true, collection: 'audit_logs' });

auditLogSchema.index({ target: 1, _id: -1 });
auditLogSchema.index({ action: 1, _id: -1 });

export default mongoose.model('AuditLog', auditLogSchema);
