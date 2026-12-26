import crypto from 'node:crypto';
import { hmac, safeEqual } from '../../shared/crypto.js';
import { redisClient } from '../../shared/redisScript.js';
import { detectImageType } from '../../shared/userInput.js';
import { safeFetch } from './safeFetch.js';

const HTML_MAX_BYTES = 512 * 1024;
const IMAGE_MAX_BYTES = 3 * 1024 * 1024;
const FOUND_TTL = 6 * 60 * 60;
const MISSING_TTL = 10 * 60;
const MAX_TAGS = 200;
const MAX_TAG_LENGTH = 2000;

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

const decodeEntities = (text) => text.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z]{2,6}));/gi, (match, decimal, hex, name) => {
    if (name) return ENTITIES[name.toLowerCase()] ?? match;
    const code = decimal ? Number(decimal) : parseInt(hex, 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
});

const cleanText = (text, max) => {
    const value = decodeEntities(text ?? '')
        .replace(/[\u202A-\u202E\u2066-\u2069]/g, '')
        .replace(/[\p{Cc}\s]+/gu, ' ')
        .trim();
    return value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value;
};

/** Vị trí dấu ">" kết thúc thẻ, bỏ qua dấu nằm trong ngoặc kép. */
const tagEnd = (html, start) => {
    let quote = null;
    const limit = Math.min(html.length, start + MAX_TAG_LENGTH);
    for (let index = start; index < limit; index += 1) {
        const char = html[index];
        if (quote) quote = char === quote ? null : quote;
        else if (char === '"' || char === "'") quote = char;
        else if (char === '>') return index;
    }
    return -1;
};

/** Quét tay thay vì một regex lớn: HTML do người lạ viết có thể cố tình làm regex chạy rất lâu. */
export const readMetadata = (html) => {
    const lower = html.toLowerCase();
    const meta = {};
    let position = 0;
    for (let count = 0; count < MAX_TAGS; count += 1) {
        const start = lower.indexOf('<meta', position);
        if (start < 0) break;
        const end = tagEnd(html, start + 5);
        position = end < 0 ? start + 5 : end;
        if (end < 0) continue;
        const attributes = {};
        for (const [, name, double, single, bare] of html.slice(start + 5, end)
            .matchAll(/(?<![\w:-])([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) {
            attributes[name.toLowerCase()] = double ?? single ?? bare;
        }
        const key = (attributes.property ?? attributes.name)?.toLowerCase();
        if (key && attributes.content) meta[key] ??= attributes.content;
    }
    const open = lower.indexOf('<title');
    const from = open < 0 ? -1 : lower.indexOf('>', open) + 1;
    const to = from > 0 ? lower.indexOf('</title', from) : -1;
    const title = to > 0 ? html.slice(from, Math.min(to, from + MAX_TAG_LENGTH)) : '';
    return {
        title: cleanText(meta['og:title'] ?? meta['twitter:title'] ?? title, 200),
        description: cleanText(meta['og:description'] ?? meta['twitter:description'] ?? meta.description, 300),
        image: decodeEntities(meta['og:image:secure_url'] ?? meta['og:image'] ?? meta['twitter:image'] ?? '').trim(),
    };
};

const decodeHtml = (body, contentType) => {
    const charset = /charset=["']?([\w-]+)/i.exec(contentType)?.[1]
        ?? /<meta[^>]{0,200}charset=["']?([\w-]+)/i.exec(body.subarray(0, 2048).toString('latin1'))?.[1];
    try {
        return new TextDecoder(charset ?? 'utf-8').decode(body);
    } catch {
        return new TextDecoder().decode(body);
    }
};

/**
 * Ảnh đi vòng qua server: người xem không để lộ IP cho trang lạ. URL phải có chữ ký do server tạo,
 * nếu không thì ai cũng dùng được server này làm proxy.
 */
const imagePath = (url) => `/link/image?${new URLSearchParams({ u: url, s: hmac('link-image', url) })}`;

const absoluteImage = (image, base) => {
    try {
        const url = new URL(image, base);
        return image && ['http:', 'https:'].includes(url.protocol) && url.href.length <= 1500 ? imagePath(url.href) : null;
    } catch {
        return null;
    }
};

const loadPreview = async (url) => {
    const page = await safeFetch(url, { accept: 'text/html,image/*;q=0.8', maxBytes: HTML_MAX_BYTES, truncate: true });
    if (page.status !== 200) return null;
    const host = new URL(page.url).hostname;
    if (detectImageType(page.body)) return { url, host, title: '', description: '', image: imagePath(page.url) };
    if (!/^(text\/html|application\/xhtml\+xml)/i.test(page.contentType)) return null;
    const { title, description, image } = readMetadata(decodeHtml(page.body, page.contentType));
    // host là tên miền thật của đích, không dùng og:site_name vì trang tự khai được.
    return title ? { url, host, title, description, image: absoluteImage(image, page.url) } : null;
};

/** Trả về thông tin xem trước, hoặc null nếu trang không có gì để hiện hay không được phép truy cập. */
export const getPreview = async (url) => {
    const redis = redisClient();
    const key = `link-preview:${crypto.createHash('sha256').update(url).digest('hex')}`;
    const cached = await redis.get(key);
    if (cached) return JSON.parse(cached);
    const preview = await loadPreview(url).catch(() => null);
    await redis.set(key, JSON.stringify(preview), { EX: preview ? FOUND_TTL : MISSING_TTL });
    return preview;
};

export const loadPreviewImage = async (url, signature) => {
    if (typeof url !== 'string' || !safeEqual(hmac('link-image', url), signature)) return null;
    try {
        const { status, body } = await safeFetch(url, { accept: 'image/webp,image/png,image/jpeg', maxBytes: IMAGE_MAX_BYTES });
        const type = status === 200 && detectImageType(body);
        return type ? { type, body } : null;
    } catch {
        return null;
    }
};
