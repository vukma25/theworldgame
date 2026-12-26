import multer from 'multer'
import { AppError } from '../shared/errors.js'
import {
    IMAGE_MAX_BYTES, IMAGE_SIZE_ERROR, IMAGE_TYPES, IMAGE_TYPE_ERROR, MEDIA_TYPES, MEDIA_TYPE_ERROR,
    VIDEO_MAX_BYTES, VIDEO_SIZE_ERROR, detectImageType, detectMediaType
} from '../shared/userInput.js'

const tooLarge = (message) => new AppError(413, 'FILE_TOO_LARGE', message)

/** Nhận tối đa một file ở trường `field`. Không có file thì vẫn cho qua, controller tự quyết định. */
const receive = ({ types, typeError, maxBytes, sizeError, detect }) => {
    const wrongType = () => new AppError(415, 'UNSUPPORTED_FILE', typeError)
    const upload = multer({
        storage: multer.memoryStorage(),
        limits: { fileSize: maxBytes, files: 1, fields: 10, fieldSize: 64 * 1024 },
        // Loại sớm, trước khi đọc nội dung vào bộ nhớ.
        fileFilter: (req, file, callback) => {
            if (types.includes(file.mimetype)) callback(null, true)
            else callback(wrongType())
        }
    })
    return (field) => (req, res, next) => {
        upload.single(field)(req, res, (error) => {
            if (error instanceof multer.MulterError) {
                return next(error.code === 'LIMIT_FILE_SIZE'
                    ? tooLarge(sizeError)
                    : new AppError(400, 'BAD_UPLOAD', 'Dữ liệu tải lên không hợp lệ'))
            }
            if (error) return next(error)
            if (req.file) {
                // Loại thật của file, xác định từ nội dung.
                const type = detect(req.file.buffer)
                if (!type) return next(wrongType())
                if (IMAGE_TYPES.includes(type) && req.file.size > IMAGE_MAX_BYTES) return next(tooLarge(IMAGE_SIZE_ERROR))
                req.file.mimetype = type
            }
            next()
        })
    }
}

export const uploadImage = receive({
    types: IMAGE_TYPES, typeError: IMAGE_TYPE_ERROR, maxBytes: IMAGE_MAX_BYTES, sizeError: IMAGE_SIZE_ERROR, detect: detectImageType
})

/** Ảnh tối đa 5 MB, video tối đa 25 MB. */
export const uploadMedia = receive({
    types: MEDIA_TYPES, typeError: MEDIA_TYPE_ERROR, maxBytes: VIDEO_MAX_BYTES, sizeError: VIDEO_SIZE_ERROR, detect: detectMediaType
})
