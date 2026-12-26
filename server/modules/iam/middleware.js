import { AppError } from '../../shared/errors.js';
import { sessionCookie } from './cookies.js';
import { authenticate } from './services/authenticate.service.js';

/** Yêu cầu đăng nhập. Gắn req.user (không chứa trường bí mật) và req.sessionId. */
export const requireAuth = async (req, res, next) => {
    const [scheme, accessToken] = (req.get('authorization') ?? '').split(' ');
    const { user, session } = await authenticate({
        accessToken: scheme === 'Bearer' ? accessToken : null,
        cookieValue: sessionCookie(req),
    });
    req.user = user;
    req.sessionId = String(session._id);
    next();
};

/** Khách vẫn đi tiếp (không có req.user). Đã gửi token thì token phải hợp lệ, để client biết mà làm mới. */
export const optionalAuth = (req, res, next) => (req.get('authorization') ? requireAuth(req, res, next) : next());

/** Dùng sau requireAuth: requireRole('admin', 'moderator') */
export const requireRole = (...roles) => (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
        throw new AppError(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này');
    }
    next();
};

/**
 * Dùng sau requireAuth cho các API cũ còn nhận id người dùng từ body.
 * Id khác người đang đăng nhập bị từ chối; thiếu thì điền bằng id trong phiên.
 */
export const enforceSelf = (field) => (req, res, next) => {
    const self = String(req.user._id);
    const claimed = req.body?.[field];
    if (claimed !== undefined && String(claimed) !== self) {
        throw new AppError(403, 'FORBIDDEN', 'Bạn không thể thao tác thay người khác');
    }
    req.body = { ...req.body, [field]: self };
    next();
};
