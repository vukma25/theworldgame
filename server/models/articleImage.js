import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

/** Ảnh đã tải lên để dùng trong bài viết. Bài chỉ giữ mã ảnh, nên không chèn được địa chỉ ảnh lạ. */
const articleImageSchema = new mongoose.Schema({
    url: { type: String, required: true },
    publicId: { type: String, required: true },
    width: Number,
    height: Number,
    by: { type: ObjectId, ref: 'User', required: true },
}, { timestamps: true, collection: 'article_images' });

articleImageSchema.index({ createdAt: 1 });

export default mongoose.model('ArticleImage', articleImageSchema);
