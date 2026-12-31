import User from '../../../models/user.js';
import { emailTaken } from '../errors.js';
import { walletOf } from '../../shop/coins.js';

const toUsername = (name) => {
    const clean = String(name ?? '').replace(/[\p{C}<>]/gu, '').trim();
    const short = Array.from(clean).slice(0, 30).join('').slice(0, 30).trim();
    return short.length >= 2 ? short : 'Người chơi mới';
};

/** Người khác vừa đăng ký cùng email trong lúc ta chờ OTP: index unique chặn lại. */
export const createUser = async ({ username, ...fields }) => {
    try {
        return await User.create({ ...fields, username: toUsername(username), emailVerifiedAt: fields.email ? new Date() : null });
    } catch (error) {
        if (error.code === 11000) throw emailTaken();
        throw error;
    }
};

export const findByProvider = ({ provider, providerId }) => User.findOne({ [`oauth.${provider}Id`]: providerId });

export const createFromProfile = ({ provider, providerId, name, avatar }, email) => createUser({
    username: name, email, avatar, oauth: { [`${provider}Id`]: providerId },
});

/** Chỉ gọi sau khi người dùng đã chứng minh sở hữu email (và TOTP nếu có bật). */
export const linkProfile = async (user, { provider, providerId, avatar }) => {
    const update = { $set: { [`oauth.${provider}Id`]: providerId } };
    if (!user.avatar && avatar) update.$set.avatar = avatar;
    if (!user.emailVerifiedAt) {
        // Email chưa từng xác minh: mật khẩu hiện có có thể do kẻ khác đặt trước để chiếm tài khoản.
        update.$set.emailVerifiedAt = new Date();
        update.$unset = { passwordHash: '' };
    }
    try {
        await User.updateOne({ _id: user._id }, update);
    } catch (error) {
        if (error.code === 11000) throw emailTaken();
        throw error;
    }
};

/** Dữ liệu tài khoản trả về cho chính chủ. Liệt kê từng trường để trường mới không tự lộ ra ngoài. */
export const toSelf = (user) => ({
    _id: user._id,
    username: user.username,
    email: user.email ?? null,
    role: user.role,
    avatar: user.avatar,
    ...walletOf(user),
    bio: user.bio,
    socialLinks: user.socialLinks,
    friends: user.friends,
    friendRequests: user.friendRequests,
    blackList: user.blackList ?? [],
    createdAt: user.createdAt,
    totpEnabled: Boolean(user.security?.totpEnabled),
});

export const getSecurityOverview = async (userId) => {
    const user = await User.findById(userId).select('+passwordHash +security.backupCodeHashes').lean();
    return {
        email: user.email ?? null,
        emailVerified: Boolean(user.emailVerifiedAt),
        hasPassword: Boolean(user.passwordHash),
        totpEnabled: Boolean(user.security?.totpEnabled),
        backupCodesLeft: user.security?.backupCodeHashes?.length ?? 0,
        googleLinked: Boolean(user.oauth?.googleId),
        facebookLinked: Boolean(user.oauth?.facebookId),
    };
};
