export const isStaff = (user) => ['support', 'moderator', 'admin'].includes(user?.role)

export const ROLES = { user: 'Người dùng', support: 'Hỗ trợ', moderator: 'Kiểm duyệt', admin: 'Quản trị' }

export const ACTIONS = {
    warn: 'Cảnh cáo',
    mute: 'Cấm chat',
    unmute: 'Gỡ cấm chat',
    ban: 'Khóa tài khoản',
    unban: 'Mở khóa',
    revoke_sessions: 'Đăng xuất mọi thiết bị',
    role: 'Đổi vai trò',
    close_report: 'Đóng báo cáo',
    void_result: 'Hủy kết quả',
    restore_result: 'Khôi phục kết quả',
    reset_rating: 'Đặt lại điểm',
    announce: 'Đăng thông báo',
    end_announcement: 'Gỡ thông báo',
    change_theme: 'Đổi giao diện ngày lễ',
    close_game: 'Tạm đóng game',
    open_game: 'Mở lại game',
    publish_article: 'Đăng bài',
    edit_article: 'Sửa bài đang đăng',
    unpublish_article: 'Gỡ bài',
    delete_article: 'Xóa bài',
}
/** Thao tác trên cả trang, không nhắm vào người nào */
export const SITE_ACTIONS = ['announce', 'end_announcement', 'change_theme', 'close_game', 'open_game', 'publish_article', 'edit_article', 'unpublish_article', 'delete_article']

export const OUTCOMES = { violation: 'Có vi phạm', dismissed: 'Không vi phạm' }
export const REPORT_KINDS = { message: 'Tin nhắn', user: 'Hồ sơ' }
export const REMOVALS = { message: 'Tin nhắn bị báo cáo', username: 'Tên hiển thị', avatar: 'Ảnh đại diện', bio: 'Phần giới thiệu', links: 'Liên kết mạng xã hội' }

export const formatTime = (value) => new Date(value).toLocaleString('vi-VN', {
    hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric'
})

export const untilText = (until) => (until ? `đến ${formatTime(until)}` : 'vĩnh viễn')

const BROWSERS = [['Edg/', 'Edge'], ['OPR/', 'Opera'], ['Firefox/', 'Firefox'], ['Chrome/', 'Chrome'], ['Safari/', 'Safari']]
const SYSTEMS = [['Android', 'Android'], ['iPhone', 'iPhone'], ['iPad', 'iPad'], ['Windows', 'Windows'], ['Mac OS', 'macOS'], ['Linux', 'Linux']]
export const deviceName = (userAgent = '') => {
    const find = (list) => list.find(([key]) => (userAgent ?? '').includes(key))?.[1]
    return [find(BROWSERS), find(SYSTEMS)].filter(Boolean).join(' trên ') || 'Thiết bị không rõ'
}
