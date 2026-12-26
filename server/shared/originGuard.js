import env from '../config/env.js';
import { AppError } from './errors.js';

/**
 * Chống CSRF. Cookie phải để SameSite=None vì client và server khác tên miền,
 * nên mọi yêu cầu thay đổi dữ liệu phải chứng minh nó đến từ đúng giao diện của mình.
 */
export const originGuard = (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    if (req.get('origin') !== env.clientOrigin) {
        throw new AppError(403, 'BAD_ORIGIN', 'Nguồn yêu cầu không hợp lệ');
    }
    next();
};
