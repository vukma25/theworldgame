import { useEffect } from 'react'
import { pageOf, titleOf } from '../Components/Navbar/Static/Links'
import data from './pages.json'

const { site, pages } = data

/** Tìm thẻ trong <head>, chưa có thì tạo. */
const tag = (selector, name, attributes) => {
    const found = document.head.querySelector(selector)
    if (found) return found
    const element = document.createElement(name)
    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value))
    return document.head.appendChild(element)
}

/**
 * Đổi tiêu đề và các thẻ dành cho công cụ tìm kiếm khi chuyển trang trong ứng dụng. Lần tải đầu tiên thì các thẻ này
 * đã có sẵn trong HTML (scripts/prerender.js, api/news.js). Không có `path` nghĩa là trang không cho lên kết quả tìm kiếm.
 */
export const setSeo = ({ title, description, path }) => {
    document.title = title
    tag('meta[name="description"]', 'meta', { name: 'description' }).setAttribute('content', description ?? site.description)
    if (path) {
        document.head.querySelector('meta[name="robots"]')?.remove()
        tag('link[rel="canonical"]', 'link', { rel: 'canonical' }).setAttribute('href', site.url + path)
    } else {
        document.head.querySelector('link[rel="canonical"]')?.remove()
        tag('meta[name="robots"]', 'meta', { name: 'robots' }).setAttribute('content', 'noindex')
    }
}

export const articleTitle = (title) => `${title} | ${site.name}`

/** Bài viết tự đặt tiêu đề sau khi tải xong nên không đụng tới ở đây. */
export const usePageSeo = (pathname) => {
    useEffect(() => {
        const page = pageOf(pathname)
        if (page === '/news' && !/^\/news\/*$/.test(pathname)) return
        setSeo(pages[page] ? { ...pages[page], path: page } : { title: `${titleOf(page)} | ${site.name}` })
    }, [pathname])
}
