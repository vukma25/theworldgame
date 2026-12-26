import dns from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';

const TIMEOUT_MS = 5000;
const MAX_REDIRECTS = 3;

const subnets = (family, list) => {
    const block = new net.BlockList();
    for (const [address, prefix] of list) block.addSubnet(address, prefix, family);
    return block;
};

const PRIVATE_V4 = subnets('ipv4', [
    ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
    ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
    ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
]);
const GLOBAL_V6 = subnets('ipv6', [['2000::', 3]]);
// Nằm trong 2000::/3 nhưng dành riêng, hoặc bọc một địa chỉ IPv4 bên trong (Teredo, 6to4).
const SPECIAL_V6 = subnets('ipv6', [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]]);

export const isPublicAddress = (address) => {
    if (net.isIPv4(address)) return !PRIVATE_V4.check(address, 'ipv4');
    if (net.isIPv6(address)) return GLOBAL_V6.check(address, 'ipv6') && !SPECIAL_V6.check(address, 'ipv6');
    return false;
};

/** Tách riêng để test thay thế được. Không có biến môi trường nào nới lỏng các quy tắc này. */
export const network = {
    resolve: (hostname) => dns.lookup(hostname, { all: true }),
    isAllowedAddress: isPublicAddress,
    isAllowedPort: (port) => port === '',
};

export class BlockedUrlError extends Error {}

const parseTarget = (input) => {
    const url = new URL(input);
    if (!['http:', 'https:'].includes(url.protocol)) throw new BlockedUrlError('Giao thức không được phép');
    if (url.username || url.password) throw new BlockedUrlError('URL chứa thông tin đăng nhập');
    if (!network.isAllowedPort(url.port)) throw new BlockedUrlError('Cổng không được phép');
    // new URL đã đưa mọi cách viết (0x7f.1, 2130706433...) về dạng IP chuẩn.
    if (net.isIP(url.hostname.replace(/^\[|\]$/g, ''))) throw new BlockedUrlError('Không truy cập địa chỉ IP trực tiếp');
    return url;
};

const abortable = (promise, signal) => new Promise((resolve, reject) => {
    signal.throwIfAborted();
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    promise.then(resolve, reject);
});

/** Phân giải tên miền đúng một lần rồi kết nối vào chính IP đã kiểm tra, nên DNS rebinding không có tác dụng. */
const pinAddress = async (url, signal) => {
    const addresses = await abortable(network.resolve(url.hostname), signal);
    if (!addresses.length || addresses.some(({ address }) => !network.isAllowedAddress(address))) {
        throw new BlockedUrlError('Tên miền trỏ tới địa chỉ không công khai');
    }
    const pinned = addresses.find(({ family }) => family === 4) ?? addresses[0];
    return (hostname, options, callback) => (options.all
        ? callback(null, [pinned])
        : callback(null, pinned.address, pinned.family));
};

const openResponse = async (url, accept, signal) => {
    const lookup = await pinAddress(url, signal);
    return new Promise((resolve, reject) => {
        const client = url.protocol === 'https:' ? https : http;
        const request = client.get(url, {
            lookup,
            signal,
            agent: false,
            maxHeaderSize: 16 * 1024,
            // identity: không giải nén, tránh "zip bomb". Không gửi cookie hay thông tin người dùng.
            headers: { accept, 'accept-encoding': 'identity', 'user-agent': 'Mozilla/5.0 (compatible; LinkPreviewBot/1.0)' },
        }, resolve);
        request.on('error', reject);
    });
};

const readBody = async (response, maxBytes, truncate) => {
    if (!['', 'identity'].includes(response.headers['content-encoding'] ?? '')) throw new Error('Nội dung bị nén');
    const chunks = [];
    let size = 0;
    for await (const chunk of response) {
        size += chunk.length;
        chunks.push(chunk);
        if (size > maxBytes) {
            if (!truncate) throw new Error('Nội dung quá lớn');
            break;
        }
    }
    return Buffer.concat(chunks).subarray(0, maxBytes);
};

/**
 * Tải một URL do người dùng đưa mà không để lộ mạng nội bộ (chống SSRF): chỉ http/https cổng mặc định,
 * chỉ IP công khai, và mỗi lần chuyển hướng đều bị kiểm tra lại từ đầu.
 * maxBytes = 0: chỉ cần biết đích cuối cùng, không đọc nội dung.
 */
export const safeFetch = async (input, { accept = '*/*', maxBytes = 0, truncate = false } = {}) => {
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    let url = parseTarget(input);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
        const response = await openResponse(url, accept, signal);
        try {
            const { statusCode: status, headers } = response;
            if (status >= 300 && status < 400 && headers.location) {
                url = parseTarget(new URL(headers.location, url));
                continue;
            }
            const body = maxBytes ? await readBody(response, maxBytes, truncate) : null;
            return { url: url.href, status, contentType: headers['content-type'] ?? '', body };
        } finally {
            response.destroy();
        }
    }
    throw new BlockedUrlError('Chuyển hướng quá nhiều lần');
};
