import AuditLog from '../../models/auditLog.js';
import { PAGE } from './constants.js';

/** Ghi nhật ký rồi mới chạy `work`. Không ghi được nhật ký thì thao tác cũng không chạy. */
export const audited = async (entry, work) => {
    const log = await AuditLog.create(entry);
    const close = (status) => AuditLog.updateOne({ _id: log._id }, { status })
        .catch((error) => console.error('[admin] Không cập nhật được nhật ký', String(log._id), error.message));
    try {
        const result = await work();
        await close('done');
        return result;
    } catch (error) {
        await close('failed');
        throw error;
    }
};

export const listAudit = async ({ target, action, before }) => {
    const rows = await AuditLog.find({ ...(target && { target }), ...(action && { action }), ...(before && { _id: { $lt: before } }) })
        .sort({ _id: -1 }).limit(PAGE + 1)
        .populate('actor', 'username avatar').populate('target', 'username avatar').lean();
    return { entries: rows.slice(0, PAGE), hasMore: rows.length > PAGE };
};
