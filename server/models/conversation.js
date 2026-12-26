import mongoose from "mongoose";

const conversationSchema = new mongoose.Schema({
    name: { type: String, maxLength: 100 },
    avatar: { type: String },
    avatarPublicId: { type: String, select: false },
    // Chỉ nhóm mới có chủ
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    // Hai id đã sắp xếp, chỉ có ở chat riêng; index unique bên dưới chặn tạo trùng.
    pairKey: { type: String, select: false },
    members: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        _id: false
    }],
    type: { type: String, enum: ['public', 'private', 'group'], default: 'private' },
    pinnedMessage: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Message' }],
    lastMessage: { type: mongoose.Schema.Types.ObjectId, ref: 'Message' },
    requestJoin: [{
        from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        status: { type: String, enum: ["pending", "accepted", "rejected"], default: "pending" },
        _id: false
    }],
    unread: [{
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        count: { type: Number, min: 0 },
        _id: false
    }]
}, { timestamps: true });

conversationSchema.index({ members: 1, updatedAt: -1 });
conversationSchema.index({ pairKey: 1 }, { unique: true, partialFilterExpression: { pairKey: { $type: 'string' } } });

export default mongoose.model('Conversation', conversationSchema)