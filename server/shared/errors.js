/** Lỗi có chủ đích: message được phép hiển thị cho người dùng, code để client xử lý. */
export class AppError extends Error {
    constructor(status, code, message, details = {}) {
        super(message);
        this.status = status;
        this.code = code;
        this.details = details;
    }
}

export const errorHandler = (err, req, res, next) => {
    if (res.headersSent) return next(err);

    if (err instanceof AppError) {
        if (err.details.retryAfter) res.set('Retry-After', String(err.details.retryAfter));
        return res.status(err.status).json({ message: err.message, code: err.code, ...err.details });
    }
    // Lỗi do body-parser (JSON hỏng, quá lớn...)
    if (err.expose && err.status >= 400 && err.status < 500) {
        return res.status(err.status).json({ message: 'Yêu cầu không hợp lệ', code: 'BAD_REQUEST' });
    }

    console.error(`[${req.method} ${req.path}]`, err);
    return res.status(500).json({ message: 'Dịch vụ đang bận hoặc đang bảo trì, vui lòng thử lại sau', code: 'INTERNAL' });
};
