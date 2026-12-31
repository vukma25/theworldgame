import { lazy } from 'react'

const KEY = 'reloaded_for'

/**
 * Trang tải khi mở. Người đang để tab từ trước lúc có bản mới thì file cũ không còn trên máy chủ: tải lại trang một lần
 * để lấy bản mới, vẫn lỗi thì để trang báo lỗi hiện ra.
 */
export const lazyPage = (load) => lazy(async () => {
    try {
        const page = await load()
        sessionStorage.removeItem(KEY)
        return page
    } catch (error) {
        if (sessionStorage.getItem(KEY) === window.location.pathname) throw error
        sessionStorage.setItem(KEY, window.location.pathname)
        window.location.reload()
        return new Promise(() => {})
    }
})
