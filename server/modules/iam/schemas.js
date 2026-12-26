import { z } from 'zod';
import { ACTION, OTP } from './constants.js';

const COMMON_PASSWORDS = ['password', '1234567890', 'qwertyuiop', 'matkhau', 'iloveyou', 'theworldgame', 'abc123', '0123456789'];

const email = z.string('Vui lòng nhập email').trim().toLowerCase().max(254, 'Email quá dài').pipe(z.email('Email không hợp lệ'));

const newPassword = z.string('Vui lòng nhập mật khẩu')
    .min(10, 'Mật khẩu phải có ít nhất 10 ký tự')
    // bcrypt bỏ qua mọi thứ sau byte thứ 72.
    .refine((value) => Buffer.byteLength(value) <= 72, 'Mật khẩu quá dài (tối đa 72 byte)')
    .refine((value) => new Set(value).size >= 5, 'Mật khẩu có quá nhiều ký tự lặp lại')
    .refine((value) => {
        const lower = value.toLowerCase();
        return !COMMON_PASSWORDS.some((word) => lower.replaceAll(word, '').length < 4);
    }, 'Mật khẩu quá phổ biến, hãy chọn mật khẩu khác');

const username = z.string('Vui lòng nhập tên người dùng').trim()
    .min(2, 'Tên người dùng phải có ít nhất 2 ký tự')
    .max(30, 'Tên người dùng tối đa 30 ký tự')
    .regex(/^[^\p{C}<>]+$/u, 'Tên người dùng chứa ký tự không hợp lệ');

// Chấp nhận Email OTP, TOTP hoặc mã dự phòng; service quyết định loại nào hợp lệ ở từng bước.
const code = z.string('Vui lòng nhập mã xác thực').trim().min(6, 'Mã xác thực không hợp lệ').max(20, 'Mã xác thực không hợp lệ');
const emailCode = z.string('Vui lòng nhập mã xác thực').trim().regex(new RegExp(`^\\d{${OTP.LENGTH}}$`), `Mã xác thực gồm ${OTP.LENGTH} chữ số`);
const action = z.enum(Object.values(ACTION), 'Thao tác không hợp lệ');

export const schemas = Object.freeze({
    register: z.object({ username, email, password: newPassword })
        .refine((data) => !data.password.toLowerCase().includes(data.email.split('@')[0]) || data.email.split('@')[0].length < 4,
            { message: 'Mật khẩu không được chứa email', path: ['password'] }),
    login: z.object({ email, password: z.string('Vui lòng nhập mật khẩu').min(1, 'Vui lòng nhập mật khẩu').max(200, 'Mật khẩu quá dài') }),
    email: z.object({ email }),
    code: z.object({ code }),
    emailCode: z.object({ code: emailCode }),
    resetPassword: z.object({ password: newPassword }),
    changePassword: z.object({ currentPassword: z.string().max(200).optional(), password: newPassword }),
    provider: z.object({ provider: z.enum(['google', 'facebook'], 'Nhà cung cấp không hợp lệ') }),
    stepUpStart: z.object({ action }),
    stepUpVerify: z.object({ action, code }),
});
