import crypto from 'node:crypto';
import net from 'node:net';
import { domainToUnicode } from 'node:url';
import env from '../../config/env.js';
import { redisClient } from '../../shared/redisScript.js';
import { safeFetch } from './safeFetch.js';

/** Mức rủi ro, tăng dần. ok nghĩa là không thấy dấu hiệu xấu, KHÔNG có nghĩa là chắc chắn an toàn. */
export const LEVEL = Object.freeze({ OK: 'ok', CAUTION: 'caution', DANGER: 'danger' });

const BRANDS = {
    facebook: ['facebook.com', 'fb.com', 'facebook.net'],
    messenger: ['messenger.com'],
    instagram: ['instagram.com'],
    google: ['google.dev', 'google.com', 'withgoogle.com'],
    youtube: ['youtube.com', 'youtube-nocookie.com'],
    microsoft: ['microsoft.com', 'microsoftonline.com'],
    paypal: ['paypal.com', 'paypal.me'],
    icloud: ['icloud.com'],
    netflix: ['netflix.com'],
    discord: ['discord.com', 'discord.gg'],
    steamcommunity: ['steamcommunity.com'],
    roblox: ['roblox.com'],
    garena: ['garena.vn', 'garena.com'],
    shopee: ['shopee.vn', 'shopee.com'],
    vietcombank: ['vietcombank.com.vn'],
    techcombank: ['techcombank.com', 'techcombank.com.vn'],
    momo: ['momo.vn'],
};
const SHORTENERS = new Set(['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'is.gd', 'v.gd', 'ow.ly', 'cutt.ly', 'rb.gy', 'shorturl.at', 's.id', 't.ly', 'buff.ly', 'rebrand.ly']);
const RISKY_TLDS = new Set(['zip', 'mov', 'tk', 'ml', 'ga', 'cf', 'gq', 'top', 'click', 'icu', 'cyou', 'rest']);
const EXECUTABLE = /\.(exe|msi|scr|bat|cmd|ps1|vbs|jar|apk|dmg|pkg|iso|lnk|hta)$/i;
const LOOKALIKES = { 0: 'o', 1: 'l', 3: 'e', 4: 'a', 5: 's', 7: 't', а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', х: 'x', у: 'y', і: 'i', ѕ: 's', ο: 'o', α: 'a' };

/** Tên miền đăng ký, gần đúng: đủ cho .com lẫn .com.vn mà không cần tải Public Suffix List. */
const registrable = (host) => {
    const labels = host.split('.');
    const secondLevel = labels.length > 2 && labels.at(-1).length === 2 && /^(com|co|net|org|gov|edu|ac)$/.test(labels.at(-2));
    return labels.slice(secondLevel ? -3 : -2).join('.');
};

const oneEditApart = (a, b) => {
    if (a === b || Math.abs(a.length - b.length) > 1) return false;
    let start = 0;
    while (start < a.length && a[start] === b[start]) start += 1;
    const [restA, restB] = [a.slice(start), b.slice(start)];
    return restA.slice(1) === restB.slice(1) || restA.slice(1) === restB || restA === restB.slice(1);
};

const checkBrand = (host) => {
    const domain = registrable(host);
    // google.co.jp, shopee.co.id...: đúng tên thương hiệu và đuôi quốc gia.
    const isNational = ['google', 'shopee'].includes(domain.split('.')[0]) && /^[a-z]+(\.(com|co))?\.[a-z]{2}$/.test(domain);
    if (isNational || Object.values(BRANDS).flat().includes(domain)) return null;

    const words = domainToUnicode(host).split(/[.-]/).filter(Boolean);
    for (const brand of Object.keys(BRANDS)) {
        for (const word of words) {
            const plain = [...word].map((char) => LOOKALIKES[char] ?? char).join('').replaceAll('rn', 'm');
            if (word !== brand && plain === brand) return [LEVEL.DANGER, `Tên miền giả dạng "${brand}" bằng ký tự gần giống`];
            if (word === brand) return [LEVEL.CAUTION, `Tên miền có chữ "${brand}" nhưng không phải trang chính thức quen thuộc`];
            if (brand.length >= 7 && oneEditApart(word, brand)) return [LEVEL.CAUTION, `Tên miền rất giống "${brand}"`];
        }
    }
    return null;
};

/** Xét riêng chuỗi URL, không truy cập mạng. */
export const assessUrl = (input) => {
    const url = new URL(input);
    const host = url.hostname;
    const findings = [];
    const add = (level, reason) => findings.push([level, reason]);

    if (url.username || url.password) add(LEVEL.DANGER, `Phần trước dấu @ chỉ để đánh lừa, đích thật là ${host}`);
    if (net.isIP(host.replace(/^\[|\]$/g, ''))) add(LEVEL.DANGER, 'Dùng địa chỉ IP thay cho tên miền');
    else {
        if (!host.includes('.')) add(LEVEL.CAUTION, 'Trỏ tới máy trong mạng nội bộ');
        const brand = checkBrand(host);
        if (brand) add(...brand);
        else if (/(^|\.)xn--/.test(host)) add(LEVEL.CAUTION, `Tên miền có ký tự đặc biệt dễ gây nhầm: ${domainToUnicode(host)}`);
        if (RISKY_TLDS.has(host.split('.').at(-1))) add(LEVEL.CAUTION, `Đuôi .${host.split('.').at(-1)} hay bị dùng để lừa đảo`);
    }
    if (SHORTENERS.has(host)) add(LEVEL.CAUTION, 'Liên kết rút gọn, che mất địa chỉ thật');
    if (url.port) add(LEVEL.CAUTION, `Dùng cổng lạ (${url.port})`);
    if (EXECUTABLE.test(url.pathname)) add(LEVEL.CAUTION, 'Có thể tải về một file cài đặt');
    if (url.protocol === 'http:') add(LEVEL.CAUTION, 'Kết nối không được mã hóa (http)');
    return findings;
};

const THREATS = {
    MALWARE: 'Google Safe Browsing: trang chứa phần mềm độc hại',
    SOCIAL_ENGINEERING: 'Google Safe Browsing: trang lừa đảo',
    UNWANTED_SOFTWARE: 'Google Safe Browsing: phần mềm không mong muốn',
    POTENTIALLY_HARMFUL_APPLICATION: 'Google Safe Browsing: ứng dụng có hại',
};

/** Tra danh sách của Google. Chỉ chạy khi có SAFE_BROWSING_KEY; tra không được thì trả null. */
const lookUpThreat = async (urls) => {
    if (!env.safeBrowsingKey) return null;
    const redis = redisClient();
    const key = `link-threat:${crypto.createHash('sha256').update(urls.join('\n')).digest('hex')}`;
    const cached = await redis.get(key);
    if (cached !== null) return cached;
    try {
        const response = await fetch('https://safebrowsing.googleapis.com/v4/threatMatches:find', {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-goog-api-key': env.safeBrowsingKey },
            signal: AbortSignal.timeout(3000),
            body: JSON.stringify({
                client: { clientId: 'link-check', clientVersion: '1.0' },
                threatInfo: {
                    threatTypes: Object.keys(THREATS),
                    platformTypes: ['ANY_PLATFORM'],
                    threatEntryTypes: ['URL'],
                    threatEntries: urls.map((url) => ({ url })),
                },
            }),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const threat = (await response.json()).matches?.[0]?.threatType ?? '';
        await redis.set(key, threat, { EX: 5 * 60 });
        return threat;
    } catch (error) {
        console.error('Safe Browsing lỗi:', error.message);
        return null;
    }
};

/** Đánh giá đầy đủ khi người dùng bấm vào liên kết. */
export const checkLink = async (input) => {
    const { href, hostname } = new URL(input);
    const findings = assessUrl(href);
    let destination = null;
    if (SHORTENERS.has(hostname)) {
        destination = await safeFetch(href).then(({ url }) => url, () => null);
        if (destination && destination !== href) findings.push(...assessUrl(destination));
        else destination = null;
    }
    const threat = await lookUpThreat([href, destination].filter(Boolean));
    if (threat) findings.unshift([LEVEL.DANGER, THREATS[threat] ?? 'Google Safe Browsing: trang nguy hiểm']);

    const levels = findings.map(([level]) => level);
    return {
        url: href,
        host: hostname,
        displayHost: domainToUnicode(hostname) || hostname,
        destination,
        level: [LEVEL.DANGER, LEVEL.CAUTION].find((level) => levels.includes(level)) ?? LEVEL.OK,
        reasons: [...new Set(findings.map(([, reason]) => reason))],
        // Cho người dùng biết đã đối chiếu danh sách đen hay chỉ xét hình thức của URL.
        blocklistChecked: threat !== null,
    };
};
