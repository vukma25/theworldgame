import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

/** Game đang tạm đóng. Không có bản ghi nghĩa là đang mở, nên thêm game mới không phải khai báo gì. */
const closedGameSchema = new mongoose.Schema({
    // Trùng với đường dẫn trang chơi, ví dụ "snake"
    _id: { type: String },
    message: { type: String, default: '', maxLength: 200 },
    by: { type: ObjectId, ref: 'User', required: true },
}, { timestamps: true, collection: 'closed_games' });

export default mongoose.model('ClosedGame', closedGameSchema);
