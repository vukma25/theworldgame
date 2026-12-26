import bcrypt from 'bcryptjs';
import User from '../../../models/user.js';
import { randomToken } from '../../../shared/crypto.js';

const COST = 12;
// So sánh giả khi tài khoản không tồn tại, để thời gian phản hồi không khác biệt.
const DUMMY_HASH = await bcrypt.hash(randomToken(), COST);

export const hashPassword = (password) => bcrypt.hash(password, COST);

/** Trả về user nếu đúng mật khẩu, ngược lại null. */
export const verifyCredentials = async (filter, password) => {
    const user = await User.findOne(filter).select('+passwordHash');
    const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    return matches && user?.passwordHash ? user : null;
};

export const setPassword = async (userId, password) => User.updateOne({ _id: userId }, {
    passwordHash: await hashPassword(password),
    'security.passwordChangedAt': new Date(),
});
