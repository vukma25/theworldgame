import mongoose from 'mongoose';

const { ObjectId, Mixed } = mongoose.Schema.Types;

const articleSchema = new mongoose.Schema({
    title: { type: String, default: '' },
    summary: { type: String, default: '' },
    cover: { type: ObjectId, ref: 'ArticleImage', default: null },
    // Nội dung theo khối, không bao giờ lưu HTML. Hình dạng do modules/article/schemas.js kiểm tra.
    blocks: { type: [Mixed], default: [] },
    // Mọi ảnh bài đang dùng, tính cả ảnh bìa. Ảnh không nằm trong bài nào sẽ được dọn.
    images: [{ type: ObjectId, ref: 'ArticleImage' }],
    status: { type: String, enum: ['draft', 'published'], default: 'draft' },
    // Lần đăng đầu tiên, gỡ xuống rồi đăng lại vẫn giữ
    publishedAt: { type: Date, default: null },
    author: { type: ObjectId, ref: 'User', required: true },
    // Tăng sau mỗi lần ghi, để hai người cùng sửa không đè lên nhau
    revision: { type: Number, default: 1 },
}, { timestamps: true });

articleSchema.index({ status: 1, publishedAt: -1, _id: -1 });
articleSchema.index({ images: 1 });

export default mongoose.model('Article', articleSchema);
