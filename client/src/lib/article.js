import { foldText } from './userInput'

/** Địa chỉ có tên bài cho dễ đọc, nhưng chỉ mã ở cuối là quan trọng: đổi tiêu đề thì liên kết cũ vẫn mở được. */
export const articlePath = ({ _id, title }) => {
    const slug = foldText(title).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80)
    return `/news/${slug ? `${slug}-` : ''}${_id}`
}
export const articleId = (slug = '') => slug.match(/[a-f\d]{24}$/i)?.[0] ?? null

export const formatDay = (value) => new Date(value).toLocaleDateString('vi-VN', { day: 'numeric', month: 'long', year: 'numeric' })

/** Bản vừa đủ rộng để hiển thị, Cloudinary tự chọn định dạng nhẹ nhất. */
export const sized = (url, width) => url.replace('/upload/', `/upload/c_limit,w_${width},q_auto,f_auto/`)
