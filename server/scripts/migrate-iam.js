/**
 * Chuyển dữ liệu users sang schema IAM mới.
 *   npm run migrate:iam            chỉ kiểm tra, không ghi gì
 *   npm run migrate:iam -- --apply thực hiện
 * Chạy lại nhiều lần đều an toàn.
 */
import crypto from 'crypto';
import mongoose from 'mongoose';
import { pathToFileURL } from 'url';
import { getMongoUri } from '../config/env.js';
import { encrypt } from '../shared/crypto.js';

export const LEGACY_FILTER = {
    $or: ['password', 'isVerified', 'totpSecret', 'isTotpEnabled', 'googleId', 'facebookId', 'trustedDeviceIds']
        .map((field) => ({ [field]: { $exists: true } })),
};

const LEGACY_KEYS = () => [process.env.TOTP_SECRET_KEY, process.env.ACCESS_KEY, 'twg-default-totp-secret-key'].filter(Boolean);

const decryptLegacyTotp = (value) => {
    const [iv, body, tag] = String(value).split(':');
    if (!iv || !body || !tag) return null;
    for (const key of LEGACY_KEYS()) {
        try {
            const decipher = crypto.createDecipheriv('aes-256-gcm', crypto.createHash('sha256').update(key).digest(), Buffer.from(iv, 'hex'));
            decipher.setAuthTag(Buffer.from(tag, 'hex'));
            return Buffer.concat([decipher.update(Buffer.from(body, 'hex')), decipher.final()]).toString('utf8');
        } catch { /* thử khóa tiếp theo */ }
    }
    return null;
};

export const planUser = (user) => {
    const $set = {};
    const $unset = {};
    const warnings = [];
    const drop = (field) => { if (field in user) $unset[field] = ''; };

    const email = String(user.email ?? '').trim().toLowerCase();
    // Tài khoản Facebook cũ không có email được gán địa chỉ giả, không thể nhận OTP.
    if (/@(google|facebook)\.local$/.test(email)) warnings.push('email giả từ OAuth, chủ tài khoản không nhận được OTP');
    if (user.email && email !== user.email) $set.email = email;

    if (user.password && !user.passwordHash) $set.passwordHash = user.password;
    if (!('emailVerifiedAt' in user)) $set.emailVerifiedAt = user.isVerified ? (user.createdAt ?? new Date()) : null;
    for (const provider of ['googleId', 'facebookId']) {
        if (user[provider] && !user.oauth?.[provider]) $set[`oauth.${provider}`] = user[provider];
    }
    if (user.security?.totpEnabled === undefined) {
        const secret = user.isTotpEnabled && user.totpSecret ? decryptLegacyTotp(user.totpSecret) : null;
        if (user.isTotpEnabled && !secret) warnings.push('không giải mã được TOTP, sẽ TẮT TOTP và chuyển về Email OTP');
        $set['security.totpEnabled'] = Boolean(secret);
        if (secret) $set['security.totpSecretEnc'] = encrypt(secret, user._id);
    }
    ['password', 'isVerified', 'totpSecret', 'isTotpEnabled', 'googleId', 'facebookId', 'trustedDeviceIds'].forEach(drop);

    return { $set, $unset, warnings };
};

export const migrate = async (db, { apply = false, log = console.log } = {}) => {
    const users = db.collection('users');
    const duplicates = await users.aggregate([
        { $match: { email: { $type: 'string' } } },
        { $group: { _id: { $toLower: { $trim: { input: '$email' } } }, ids: { $push: '$_id' }, n: { $sum: 1 } } },
        { $match: { n: { $gt: 1 } } },
    ]).toArray();
    if (duplicates.length) {
        duplicates.forEach(({ ids }) => log(`Trùng email (khác hoa/thường): ${ids.join(', ')}`));
        throw new Error('Có tài khoản trùng email. Hãy gộp chúng thủ công trước khi chuyển dữ liệu.');
    }

    let changed = 0;
    for await (const user of users.find()) {
        const { $set, $unset, warnings } = planUser(user);
        warnings.forEach((warning) => log(`User ${user._id}: ${warning}`));
        const update = {};
        if (Object.keys($set).length) update.$set = $set;
        if (Object.keys($unset).length) update.$unset = $unset;
        if (!Object.keys(update).length) continue;
        changed += 1;
        if (apply) await users.updateOne({ _id: user._id }, update);
    }

    // Phiên cũ lưu refresh token dạng thô: bỏ hẳn, mọi người đăng nhập lại một lần.
    const existing = new Set((await db.listCollections().toArray()).map(({ name }) => name));
    const obsolete = ['sessions', 'logintickets'].filter((name) => existing.has(name));
    if (apply) for (const name of obsolete) await db.collection(name).drop();

    // Index email cũ coi "không có email" là một giá trị nên chỉ cho một tài khoản như vậy. Server tự tạo index mới khi khởi động.
    const indexes = existing.has('users') ? await users.indexes() : [];
    const oldEmailIndex = indexes.find(({ key, partialFilterExpression }) => Object.keys(key).join() === 'email' && !partialFilterExpression);
    if (oldEmailIndex) {
        if (apply) await users.dropIndex(oldEmailIndex.name);
        log(`${apply ? 'Đã' : 'Sẽ'} thay index ${oldEmailIndex.name} của users`);
    }

    log(`${apply ? 'Đã' : 'Sẽ'} cập nhật ${changed} user, xóa collection: ${obsolete.join(', ') || 'không có'}`);
    return { changed, obsolete };
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const apply = process.argv.includes('--apply');
    await import('../config/database.js').then(({ configureDns }) => configureDns());
    await mongoose.connect(getMongoUri(), { family: 4, autoIndex: false });
    try {
        console.log(`Database: ${mongoose.connection.host}/${mongoose.connection.name}${apply ? '' : ' (chỉ kiểm tra)'}`);
        await migrate(mongoose.connection.db, { apply });
        if (!apply) console.log('Chưa ghi gì. Thêm --apply để thực hiện.');
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
}
