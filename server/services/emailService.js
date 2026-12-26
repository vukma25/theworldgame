import nodemailer from 'nodemailer';
import env from '../config/env.js';
import { emailTemplate } from './templates/emailTemplate.js';

const { appName } = env.mail;

const OTP_TITLES = {
    register: 'Mã xác minh để hoàn tất đăng ký tài khoản:',
    login: 'Mã xác thực đăng nhập của bạn:',
    reset_password: 'Mã xác thực để đặt lại mật khẩu:',
    oauth: 'Mã xác minh để liên kết tài khoản Google/Facebook với email này:',
    email_change: 'Mã xác minh địa chỉ email mới của bạn:',
    step_up: 'Mã xác thực cho thay đổi bảo mật bạn vừa yêu cầu:',
};

const NOTICES = {
    password_reset: 'Mật khẩu tài khoản của bạn vừa được đặt lại. Mọi thiết bị đã bị đăng xuất.',
    password_changed: 'Mật khẩu tài khoản của bạn vừa được thay đổi.',
    totp_enabled: 'Xác thực hai lớp (TOTP) vừa được bật cho tài khoản của bạn.',
    totp_disabled: 'Xác thực hai lớp (TOTP) vừa bị tắt cho tài khoản của bạn.',
    provider_linked: 'Tài khoản của bạn vừa được liên kết thêm một cách đăng nhập bằng Google hoặc Facebook.',
    email_changed: 'Email đăng nhập của tài khoản vừa được chuyển sang một địa chỉ khác.',
};

const requiredEnv = (name) => {
    const value = process.env[name];
    if (!value) throw new Error(`MISSING_EMAIL_CONFIG_${name}`);
    return value;
};

let transporter;
const getTransporter = () => {
    transporter ??= nodemailer.createTransport({
        host: requiredEnv('SMTP_HOST'),
        // Render miễn phí chặn 587, khi đó dùng nhà cung cấp có cổng 2525
        port: Number(process.env.SMTP_PORT) || 587,
        secure: false,
        requireTLS: true,
        auth: { user: requiredEnv('SMTP_USER'), pass: requiredEnv('SMTP_PASSWORD') },
    });
    return transporter;
};

/** Dùng trong test để bắt email thay vì gửi thật. */
export const setMailTransport = (custom) => { transporter = custom; };

const send = ({ to, subject, title, code, footer }) => getTransporter().sendMail({
    from: { name: appName, address: process.env.MAIL_FROM || requiredEnv('SMTP_USER') },
    to,
    subject: `${appName} - ${subject}`,
    text: [title, code, footer].filter(Boolean).join(' '),
    html: emailTemplate({ appName, title, code, footer }),
});

export const sendOtpEmail = ({ to, otp, purpose }) => send({
    to,
    subject: 'Mã xác thực',
    title: OTP_TITLES[purpose] ?? 'Mã xác thực của bạn:',
    code: otp,
    footer: 'Mã có hiệu lực trong 10 phút và chỉ dùng được một lần. Không chia sẻ mã này với bất kỳ ai. Nếu bạn không yêu cầu, hãy bỏ qua email.',
});

export const sendAccountExistsEmail = ({ to }) => send({
    to,
    subject: 'Email đã có tài khoản',
    title: 'Có người vừa dùng email này để đăng ký hoặc đổi email, nhưng nó đã thuộc về một tài khoản.',
    footer: 'Nếu đó là bạn, hãy đăng nhập hoặc dùng chức năng quên mật khẩu. Nếu không phải, bạn không cần làm gì.',
});

/** Gửi ở nền: thông báo lỗi không được làm hỏng thao tác đã hoàn tất. */
export const sendSecurityNotice = ({ to, event }) => {
    send({
        to,
        subject: 'Thông báo bảo mật',
        title: NOTICES[event],
        footer: 'Nếu không phải bạn thực hiện, hãy dùng chức năng quên mật khẩu ngay để lấy lại tài khoản.',
    }).catch((error) => console.error('[mail] Gửi thông báo bảo mật thất bại:', error.message));
};

/** Cảnh cáo, khóa, cấm chat, đổi vai trò. Gửi ở nền như thông báo bảo mật. */
export const sendModerationNotice = ({ to, content }) => {
    send({ to, subject: 'Thông báo về tài khoản', title: content, footer: 'Đây là thông báo từ ban quản trị.' })
        .catch((error) => console.error('[mail] Gửi thông báo tài khoản thất bại:', error.message));
};

export const verifyEmailConnection = async () => {
    try {
        await getTransporter().verify();
    } catch (error) {
        console.error('Email service lỗi:', error.message);
    }
};
