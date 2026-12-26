/** Vai trò xếp từ thấp đến cao. Chỉ tác động được lên người có vai trò thấp hơn hẳn mình. */
export const RANK = Object.freeze({ user: 0, support: 1, moderator: 2, admin: 3 });
export const STAFF = Object.freeze(['support', 'moderator', 'admin']);

/** Quyền tối thiểu của từng thao tác. */
export const PERMISSIONS = Object.freeze({
    view: 'support',
    revoke_sessions: 'support',
    warn: 'moderator',
    mute: 'moderator',
    ban: 'moderator',
    ban_forever: 'admin',
    role: 'admin',
    // Xem hàng chờ thì ai cũng được, đây là quyền kết luận
    report: 'moderator',
    void_result: 'moderator',
    reset_rating: 'admin',
    audit: 'admin',
    site: 'admin',
    article: 'admin',
    // Người khác chỉ thấy email đã che
    email: 'admin',
});

export const UNLOCK_SEC = 30 * 60;
export const MAX_HOURS = 365 * 24;
export const PAGE = 20;

export const ADMIN_LIMIT = { name: 'admin-user', limit: 300, windowSec: 5 * 60 };

/** Tải ảnh cho bài viết, tốn chỗ lưu nên giới hạn riêng. */
export const IMAGE_LIMIT = { name: 'article-image-user', limit: 100, windowSec: 60 * 60 };

export const can = (role, permission) => RANK[role] >= RANK[PERMISSIONS[permission]];
/** Các vai trò thấp hơn, dùng làm điều kiện ngay trong lệnh ghi. */
export const rolesBelow = (role) => Object.keys(RANK).filter((other) => RANK[other] < RANK[role]);
