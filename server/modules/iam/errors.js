import { AppError } from '../../shared/errors.js';
import { formatTime } from '../../shared/formatTime.js';

export const flowExpired = () => new AppError(410, 'FLOW_EXPIRED', 'Phiên xác thực đã hết hạn. Vui lòng thực hiện lại từ đầu.');
export const tooManyAttempts = () => new AppError(429, 'TOO_MANY_ATTEMPTS', 'Bạn đã nhập sai 5 lần. Vui lòng thực hiện lại từ đầu.');
export const invalidCode = (attemptsLeft) => new AppError(400, 'INVALID_CODE', `Mã xác thực không đúng. Bạn còn ${attemptsLeft} lần thử.`, { attemptsLeft });
export const badCredentials = () => new AppError(401, 'BAD_CREDENTIALS', 'Email hoặc mật khẩu không đúng');
export const banned = ({ ban } = {}) => new AppError(403, 'ACCOUNT_BANNED', [
    `Tài khoản của bạn đã bị khóa${ban?.until ? ` đến ${formatTime(ban.until)}` : ''}.`,
    ban?.reason && `Lý do: ${ban.reason}`,
].filter(Boolean).join(' '));
export const unauthenticated = (code = 'UNAUTHENTICATED') => new AppError(401, code, 'Phiên đăng nhập không còn hiệu lực');
export const emailTaken = () => new AppError(409, 'EMAIL_TAKEN', 'Email này đã có tài khoản. Vui lòng đăng nhập.');
export const emailRequired = () => new AppError(409, 'EMAIL_REQUIRED', 'Hãy thêm email cho tài khoản trước khi thực hiện thao tác này');
export const stepUpRequired = (action) => new AppError(403, 'STEP_UP_REQUIRED', 'Vui lòng xác thực lại để tiếp tục', { action });
