/**
 * Cấp hoặc thu vai trò từ server. Đây là cách duy nhất để có admin đầu tiên và để hạ một admin.
 *   npm run role -- <email hoặc mã tài khoản> <user|support|moderator|admin>            chỉ kiểm tra
 *   npm run role -- <email hoặc mã tài khoản> <user|support|moderator|admin> --apply   thực hiện
 */
import mongoose from 'mongoose';
import { pathToFileURL } from 'url';
import { getMongoUri } from '../config/env.js';
import User, { USER_ROLES } from '../models/user.js';
import { audited } from '../modules/admin/audit.js';

export const setRole = async (who, role, { apply = false, log = console.log } = {}) => {
    if (!who || !USER_ROLES.includes(role)) throw new Error(`Cách dùng: npm run role -- <email hoặc mã tài khoản> <${USER_ROLES.join('|')}> [--apply]`);
    const user = await User.findOne(/^[a-f\d]{24}$/i.test(who) ? { _id: who } : { email: who.trim().toLowerCase() });
    if (!user) throw new Error('Không tìm thấy tài khoản');
    if (user.isBanned) throw new Error('Tài khoản đang bị khóa');
    if (user.role === role) return log(`${user.username} đã là ${role}, không cần làm gì.`);
    if (user.role === 'admin' && await User.countDocuments({ role: 'admin', isBanned: { $ne: true } }) < 2) {
        throw new Error('Đây là admin cuối cùng. Hãy cấp quyền cho người khác trước.');
    }

    log(`${apply ? 'Đã' : 'Sẽ'} đổi ${user.username} (${user._id}) từ ${user.role} thành ${role}`);
    if (role !== 'user' && !user.security.totpEnabled) log('Tài khoản này chưa bật TOTP, cần bật trong Cài đặt mới vào được trang quản trị.');
    if (!apply) return undefined;
    return audited({
        actorRole: 'server', action: 'role', target: user._id, reason: 'Chạy lệnh trên server', before: { role: user.role }, after: { role },
    }, () => User.updateOne({ _id: user._id, role: user.role }, { role }));
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const [who, role] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
    const apply = process.argv.includes('--apply');
    await import('../config/database.js').then(({ configureDns }) => configureDns());
    await mongoose.connect(getMongoUri(), { family: 4, autoIndex: false });
    try {
        console.log(`Database: ${mongoose.connection.host}/${mongoose.connection.name}${apply ? '' : ' (chỉ kiểm tra)'}`);
        await setRole(who, role, { apply });
        if (!apply) console.log('Chưa ghi gì. Thêm --apply để thực hiện.');
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
}
