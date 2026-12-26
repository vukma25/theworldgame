import cloudinary from './cloudinaryService.js';

const conversationFolder = (conversationId) => `conversation_image/${conversationId}`;

const upload = (buffer, options) => new Promise((resolve, reject) => {
    cloudinary.uploader
        .upload_stream({ upload_preset: 'TWG_media', ...options }, (error, result) => (error ? reject(error) : resolve(result)))
        .end(buffer);
});

export const mediaKind = (mimetype) => (mimetype.startsWith('video/') ? 'video' : 'image');

/** Tách thành object để test thay thế, không bao giờ gọi Cloudinary thật. */
const mediaService = {
    uploadMessageMedia: async (file, conversationId) => {
        const kind = mediaKind(file.mimetype);
        const result = await upload(file.buffer, { resource_type: kind, folder: conversationFolder(conversationId) });
        return {
            contentType: kind,
            // MOV chỉ chạy trên Safari; đổi đuôi thì Cloudinary tự chuyển sang MP4.
            content: kind === 'video' ? result.secure_url.replace(/\.mov$/i, '.mp4') : result.secure_url,
            publicId: result.public_id,
            media: { width: result.width, height: result.height, bytes: result.bytes, duration: result.duration },
        };
    },

    /** Truyền publicId cũ thì ghi đè ảnh cũ. */
    uploadGroupAvatar: async (file, publicId) => {
        const result = await upload(file.buffer, {
            resource_type: 'image',
            ...(publicId ? { public_id: publicId, overwrite: true, invalidate: true } : { folder: 'conversation_avatar' }),
        });
        return { avatar: result.secure_url, avatarPublicId: result.public_id };
    },

    /** Ảnh quá lớn được thu lại ngay khi tải lên, trang đọc không bao giờ cần rộng hơn thế. */
    uploadArticleImage: async (file) => {
        const result = await upload(file.buffer, { resource_type: 'image', folder: 'article', transformation: { crop: 'limit', width: 2000, height: 2000 } });
        return { url: result.secure_url, publicId: result.public_id, width: result.width, height: result.height };
    },

    destroy: (publicId, kind = 'image') => cloudinary.uploader.destroy(publicId, { resource_type: kind, invalidate: true }),

    destroyConversation: async (conversationId) => {
        const folder = conversationFolder(conversationId);
        await Promise.all(['image', 'video'].map((kind) => (
            cloudinary.api.delete_resources_by_prefix(`${folder}/`, { resource_type: kind })
        )));
        await cloudinary.api.delete_folder(folder);
    },
};

/** Dọn file là việc phụ: hỏng thì ghi log, không làm hỏng thao tác chính. */
export const inBackground = (promise, label) => {
    promise.catch((error) => console.error(`${label}:`, error?.message ?? error?.error?.message ?? error));
};

export default mediaService;
