import mongoose from 'mongoose'

const messageSchema = new mongoose.Schema({
    conversationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    sentAt: { type: Date, default: Date.now },
    content: { type: String, required: true, maxlength: 5000 },
    contentType: { type: String, enum: ["image", "video", "text", "system", "link", "image-text", "link-text"], default: "text" },
    publicId: { type: String },
    media: {
        type: new mongoose.Schema({
            width: { type: Number }, height: { type: Number },
            bytes: { type: Number }, duration: { type: Number }
        }, { _id: false })
    },
    // Xem trước của liên kết đầu tiên trong tin
    preview: {
        type: new mongoose.Schema({
            url: { type: String }, host: { type: String }, title: { type: String },
            description: { type: String }, image: { type: String }
        }, { _id: false })
    },
    // Do client sinh; gửi lại cùng mã sau khi mất mạng không tạo tin trùng
    clientId: { type: String },
    readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', _id: false }],
    edited: { type: Boolean, default: false },
    deleted: { type: Boolean, default: false },
    pinned: { type: Boolean, default: false }
}, { timestamps: true });

messageSchema.index({ conversationId: 1, sentAt: -1, _id: -1 })
messageSchema.index({ sender: 1, clientId: 1 }, { unique: true, partialFilterExpression: { clientId: { $type: 'string' } } })
messageSchema.index({ sender: 1 })

export default mongoose.model('Message', messageSchema);