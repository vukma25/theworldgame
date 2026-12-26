import {
    IMAGE_MAX_BYTES, IMAGE_SIZE_ERROR, IMAGE_TYPES, IMAGE_TYPE_ERROR, MEDIA_TYPE_ERROR,
    VIDEO_MAX_BYTES, VIDEO_SIZE_ERROR, detectMediaType
} from './userInput'

/** Trả về lý do file bị từ chối, hoặc null. Xét theo nội dung thật; server vẫn kiểm tra lại y hệt. */
export async function checkFile(file, { imagesOnly = false } = {}) {
    try {
        const type = detectMediaType(new Uint8Array(await file.slice(0, 16).arrayBuffer()))
        const isImage = IMAGE_TYPES.includes(type)
        if (!type || (imagesOnly && !isImage)) return imagesOnly ? IMAGE_TYPE_ERROR : MEDIA_TYPE_ERROR
        if (isImage) return file.size > IMAGE_MAX_BYTES ? IMAGE_SIZE_ERROR : null
        return file.size > VIDEO_MAX_BYTES ? VIDEO_SIZE_ERROR : null
    } catch {
        return 'Không đọc được file'
    }
}
