import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

/** Kết quả bị ban quản trị hủy: vẫn giữ lại để đối chiếu và khôi phục, nhưng không được tính vào đâu nữa. */
export const voidedField = {
    type: new mongoose.Schema({
        at: { type: Date, required: true },
        by: { type: ObjectId, ref: 'User', required: true },
        reason: { type: String, required: true, maxLength: 500 },
    }, { _id: false }),
    default: undefined,
};
/** Điều kiện lọc: chỉ lấy kết quả còn hiệu lực. */
export const VALID = Object.freeze({ voided: { $exists: false } });
