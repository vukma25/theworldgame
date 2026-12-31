import mongoose from 'mongoose';
import { searchFields } from '../modules/search/keys.js';

const { ObjectId } = mongoose.Schema.Types;

export const USER_ROLES = Object.freeze(['user', 'support', 'moderator', 'admin']);

const userSchema = new mongoose.Schema({
    // Tên hiển thị, được phép trùng.
    username: { type: String, required: true, trim: true, minLength: 2, maxLength: 30 },
    // Tài khoản tạo từ Facebook chưa có email cho tới khi chủ tài khoản thêm trong Cài đặt.
    email: {
        type: String,
        lowercase: true,
        trim: true,
        maxLength: 254,
        match: [/^\S+@\S+\.\S+$/, 'Email không hợp lệ'],
    },
    emailVerifiedAt: { type: Date, default: null },

    // Tính tự động từ username ở các hook bên dưới, không gán tay.
    searchName: { type: String, select: false },
    searchKeys: { type: [String], default: undefined, select: false },

    // Các trường select:false không bao giờ xuất hiện trong truy vấn thường.
    passwordHash: { type: String, select: false },
    oauth: {
        googleId: { type: String },
        facebookId: { type: String },
    },
    security: {
        totpEnabled: { type: Boolean, default: false },
        totpSecretEnc: { type: String, select: false },
        totpLastStep: { type: Number, select: false },
        backupCodeHashes: { type: [String], default: undefined, select: false },
        passwordChangedAt: { type: Date, default: null },
    },
    role: { type: String, enum: USER_ROLES, default: 'user' },
    isBanned: { type: Boolean, default: false },
    // Chỉ có khi đang bị khóa; until là null thì khóa vĩnh viễn
    ban: { type: new mongoose.Schema({ until: { type: Date, default: null }, reason: String }, { _id: false }) },
    mute: { type: new mongoose.Schema({ until: { type: Date, default: null }, reason: String }, { _id: false }) },

    avatar: { type: String },
    publicId: { type: String },
    // Xu và khung avatar, xem modules/shop
    coins: { type: Number, default: 0, min: 0 },
    earned: { day: { type: String }, coins: { type: Number } },
    frames: { type: [String], default: undefined },
    frame: { type: String },
    bio: { type: String, maxLength: 500, trim: true },
    socialLinks: {
        facebook: { type: String },
        instagram: { type: String },
        linkedin: { type: String },
        x: { type: String },
        other: { type: String },
    },

    friends: [{ type: ObjectId, ref: 'User', _id: false }],
    friendRequests: [{
        from: { type: ObjectId, ref: 'User', required: true },
        status: { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'pending' },
        _id: false,
    }],
    blackList: [{ type: ObjectId, ref: 'User', _id: false }],
}, { timestamps: true });

userSchema.pre('save', function updateSearchFields() {
    if (this.isModified('username')) this.set(searchFields(this.username));
});
userSchema.pre(['findOneAndUpdate', 'updateOne', 'updateMany'], function updateSearchFields() {
    const update = this.getUpdate();
    const username = update?.$set?.username ?? update?.username;
    if (typeof username === 'string') this.set(searchFields(username));
});

userSchema.index({ friends: 1 });
userSchema.index({ searchName: 1 });
userSchema.index({ searchKeys: 1 });
userSchema.index({ isBanned: 1 }, { partialFilterExpression: { isBanned: true } });
// Partial thay vì sparse: sparse vẫn coi null là một giá trị và sẽ báo trùng.
for (const field of ['email', 'oauth.googleId', 'oauth.facebookId']) {
    userSchema.index({ [field]: 1 }, { unique: true, partialFilterExpression: { [field]: { $type: 'string' } } });
}

export default mongoose.model('User', userSchema);
