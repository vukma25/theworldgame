import { AppError } from './errors.js';

/** Kiểm tra req.body bằng zod. Ép kiểu chuỗi cũng chặn luôn NoSQL injection dạng { "$gt": "" }. */
export const validate = (schema) => (req, res, next) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
        const issue = result.error.issues[0];
        throw new AppError(400, 'VALIDATION', issue.message, { field: issue.path.join('.') });
    }
    req.body = result.data;
    next();
};
