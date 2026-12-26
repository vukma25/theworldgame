const HOST = 'https://res.cloudinary.com/'

/** Chỉ hiện ảnh/video do chính server tải lên. Tin cũ có thể chứa URL ảnh lạ, tải về sẽ lộ IP người xem. */
export const isOwnMedia = (url) => typeof url === 'string' && url.startsWith(HOST) && url.includes('/upload/')

const transform = (url, options) => url.replace('/upload/', `/upload/${options}/`)

/** Bản nhẹ để hiện trong khung chat; bấm vào mới tải ảnh gốc. */
export const thumbnail = (url) => transform(url, 'c_limit,w_640,q_auto,f_auto')
export const videoPoster = (url) => transform(url, 'so_0,c_limit,w_640,q_auto').replace(/\.\w+$/, '.jpg')
/** Cloudinary trả về dưới dạng file đính kèm nên trình duyệt tải xuống thay vì mở. */
export const downloadUrl = (url) => transform(url, 'fl_attachment')
