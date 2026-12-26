/**
 * Quy tắc cho dữ liệu người dùng nhập ở hồ sơ, chat và khi tải file.
 * File này có hai bản GIỐNG HỆT NHAU: server/shared/userInput.js và client/src/lib/userInput.js
 * (hai gói tách riêng nên không import chéo được). Sửa một bản thì chép sang bản kia; test ở server sẽ báo nếu lệch.
 *
 * Mỗi hàm clean* trả về { value } đã làm sạch hoặc { error } để hiện cho người dùng.
 */
export const USERNAME_MIN = 2;
export const USERNAME_MAX = 30;
export const BIO_MAX = 500;
export const LINK_MAX = 300;
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const IMAGE_TYPE_ERROR = 'Chỉ nhận ảnh JPG, PNG hoặc WebP';
export const IMAGE_SIZE_ERROR = `Ảnh phải nhỏ hơn ${IMAGE_MAX_BYTES / 1024 / 1024} MB`;
export const VIDEO_MAX_BYTES = 25 * 1024 * 1024;
export const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
export const MEDIA_TYPES = [...IMAGE_TYPES, ...VIDEO_TYPES];
export const MEDIA_TYPE_ERROR = 'Chỉ nhận ảnh JPG, PNG, WebP hoặc video MP4, WebM, MOV';
export const VIDEO_SIZE_ERROR = `Video phải nhỏ hơn ${VIDEO_MAX_BYTES / 1024 / 1024} MB`;
export const MESSAGE_MAX = 5000;
export const GROUP_NAME_MAX = 60;
export const GROUP_MEMBERS_MAX = 50;

/** Đưa về chữ thường, bỏ dấu, gộp khoảng trắng: "Nguyễn  Đức" và "nguyen duc" là một khi tìm kiếm. */
export const foldText = (text) => String(text ?? '')
    .normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC')
    .toLowerCase().replace(/đ/g, 'd').replace(/\s+/g, ' ').trim();

export const cleanUsername = (input) => {
    if (typeof input !== 'string') return { error: 'Tên người dùng không hợp lệ' };
    const value = input.normalize('NFC').trim();
    if (value.length < USERNAME_MIN) return { error: `Tên người dùng phải có ít nhất ${USERNAME_MIN} ký tự` };
    if (value.length > USERNAME_MAX) return { error: `Tên người dùng tối đa ${USERNAME_MAX} ký tự` };
    if (/[\p{C}<>]/u.test(value)) return { error: 'Tên người dùng chứa ký tự không hợp lệ' };
    return { value };
};

/** Không cắt bỏ "<" hay ">": React tự escape khi hiển thị, cắt đi chỉ làm hỏng nội dung như "a < b". */
export const cleanBio = (input) => {
    if (typeof input !== 'string') return { error: 'Giới thiệu không hợp lệ' };
    const value = input
        .normalize('NFC')
        .replace(/\r\n?/g, '\n')
        // Ký tự điều khiển (trừ xuống dòng) và ký tự đảo chiều chữ dùng để đánh lừa người đọc.
        .replace(/[^\P{Cc}\n]|[\u202A-\u202E\u2066-\u2069]/gu, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    if (value.length > BIO_MAX) return { error: `Giới thiệu tối đa ${BIO_MAX} ký tự` };
    return { value };
};

/** Tin nhắn: giữ nguyên xuống dòng, bỏ ký tự điều khiển và ký tự đảo chiều chữ (hay dùng để ngụy trang liên kết). */
export const cleanMessage = (input) => {
    if (typeof input !== 'string') return { error: 'Tin nhắn không hợp lệ' };
    const value = input
        .normalize('NFC')
        .replace(/\r\n?/g, '\n')
        .replace(/[^\P{Cc}\n\t]|[\u202A-\u202E\u2066-\u2069]/gu, '')
        .trim();
    if (!value) return { error: 'Tin nhắn đang trống' };
    if (value.length > MESSAGE_MAX) return { error: `Tin nhắn tối đa ${MESSAGE_MAX} ký tự` };
    return { value };
};

export const cleanGroupName = (input) => {
    if (typeof input !== 'string') return { error: 'Tên nhóm không hợp lệ' };
    const value = input.normalize('NFC').trim();
    if (!value) return { error: 'Nhập tên nhóm' };
    if (value.length > GROUP_NAME_MAX) return { error: `Tên nhóm tối đa ${GROUP_NAME_MAX} ký tự` };
    // Cho phép \u200D vì nó dùng để ghép emoji.
    if (/[^\P{C}\u200D]|[<>]/u.test(value)) return { error: 'Tên nhóm chứa ký tự không hợp lệ' };
    return { value };
};

const LINK_PATTERN = /(?:https?:\/\/|(?<![\w@./-])www\.)[^\s<>"'`]+/gi;
const CLOSERS = { ')': '(', ']': '[', '}': '{' };

/** Dấu câu cuối câu không thuộc liên kết; dấu ngoặc đóng chỉ thuộc nếu có dấu mở ở trong. */
const trimLink = (text) => {
    let end = text.length;
    while (end > 0) {
        const last = text[end - 1];
        const inside = text.slice(0, end);
        if ('.,;:!?'.includes(last)) end -= 1;
        else if (CLOSERS[last] && inside.split(last).length > inside.split(CLOSERS[last]).length) end -= 1;
        else break;
    }
    return text.slice(0, end);
};

/** Tách tin nhắn thành các đoạn { text } và { text, url }. url luôn là http/https. */
export const splitLinks = (content) => {
    const parts = [];
    let from = 0;
    for (const match of String(content).matchAll(LINK_PATTERN)) {
        const text = trimLink(match[0]);
        let url;
        try {
            url = new URL(/^https?:/i.test(text) ? text : `https://${text}`);
        } catch {
            continue;
        }
        if (match.index > from) parts.push({ text: content.slice(from, match.index) });
        parts.push({ text, url: url.href });
        from = match.index + text.length;
    }
    if (from < content.length) parts.push({ text: content.slice(from) });
    return parts;
};

/** Mạng xã hội: đúng tên miền và đúng dạng đường dẫn hồ sơ; phần thừa sau dấu ? hoặc # bị bỏ. */
const NETWORKS = {
    facebook: {
        hosts: /^((www|m|web)\.)?(facebook\.com|fb\.com)$/,
        path: /^\/[a-z0-9.]{1,100}$/i,
        host: 'www.facebook.com',
        example: 'https://facebook.com/ten-cua-ban',
    },
    x: {
        hosts: /^((www|mobile)\.)?(x|twitter)\.com$/,
        path: /^\/@?\w{1,15}$/,
        host: 'x.com',
        example: 'https://x.com/ten_cua_ban',
    },
    instagram: {
        hosts: /^(www\.)?instagram\.com$/,
        path: /^\/[\w.]{1,30}$/,
        host: 'www.instagram.com',
        example: 'https://instagram.com/ten_cua_ban',
    },
    linkedin: {
        hosts: /^([a-z]{2,3}\.)?linkedin\.com$/,
        path: /^\/(in|company)\/([\w-]|%[0-9a-f]{2}){1,150}$/i,
        host: 'www.linkedin.com',
        example: 'https://linkedin.com/in/ten-cua-ban',
    },
};

export const SOCIAL_TYPES = [...Object.keys(NETWORKS), 'other'];

const parseUrl = (text) => {
    try {
        return new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`);
    } catch {
        return null;
    }
};

export const cleanSocialLink = (type, input) => {
    if (!SOCIAL_TYPES.includes(type) || typeof input !== 'string') return { error: 'Liên kết không hợp lệ' };
    const text = input.trim();
    if (!text) return { value: '' };

    const network = NETWORKS[type];
    const error = network ? `Liên kết phải có dạng ${network.example}` : 'Liên kết phải có dạng https://example.com';
    if (text.length > LINK_MAX) return { error: `Liên kết tối đa ${LINK_MAX} ký tự` };
    if (/[\s\p{C}]/u.test(text)) return { error };

    const url = parseUrl(text);
    // user:pass@ bị cấm vì "https://facebook.com@trang-xau.com" thực ra mở trang-xau.com.
    if (!url || !['http:', 'https:'].includes(url.protocol) || url.username || url.password) return { error };

    if (!network) {
        // Phải là tên miền thật, không phải localhost hay địa chỉ IP.
        if (!/\.([a-z]{2,}|xn--[a-z\d-]+)$/.test(url.hostname)) return { error };
        return url.href.length > LINK_MAX ? { error: `Liên kết tối đa ${LINK_MAX} ký tự` } : { value: url.href };
    }

    if (!network.hosts.test(url.hostname) || url.port) return { error };
    const path = url.pathname.replace(/\/+$/, '');
    if (type === 'facebook' && path === '/profile.php') {
        const id = url.searchParams.get('id');
        return /^\d{1,20}$/.test(id ?? '') ? { value: `https://${network.host}/profile.php?id=${id}` } : { error };
    }
    return network.path.test(path) ? { value: `https://${network.host}${path}` } : { error };
};

/** Nhận diện ảnh qua các byte đầu file. Tên file và Content-Type do trình duyệt gửi nên không đáng tin. */
export const detectImageType = (bytes) => {
    const starts = (signature, offset = 0) => signature.every((byte, index) => bytes[offset + index] === byte);
    if (starts([0xff, 0xd8, 0xff])) return 'image/jpeg';
    if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
    if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
    return null;
};

/** Như trên, thêm video. HEIC và AVIF cũng có "ftyp" nên phải xét cả tên loại. */
export const detectMediaType = (bytes) => {
    const image = detectImageType(bytes);
    if (image) return image;
    const ascii = (start, end) => String.fromCharCode(...bytes.slice(start, end));
    if (ascii(4, 8) === 'ftyp') {
        const brand = ascii(8, 12);
        if (brand === 'qt  ') return 'video/quicktime';
        return /^(isom|iso\d|mp4\d|avc1|M4V.|MSNV|dash|3gp.)$/.test(brand) ? 'video/mp4' : null;
    }
    return [0x1a, 0x45, 0xdf, 0xa3].every((byte, index) => bytes[index] === byte) ? 'video/webm' : null;
};
