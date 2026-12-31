/**
 * Vẽ hình trang trí ngày lễ vào src/assets/image/festival, sửa ở đây rồi chạy: node scripts/build-festival.js
 * Mỗi ngày lễ có: dây trang trí dưới thanh trên (garland), cảnh ở đáy trang chủ (scene), thứ rơi trong trang (fall)
 * và món nhỏ gắn lên logo (badge).
 */
const { mkdirSync, writeFileSync } = require('fs')
const { join } = require('path')

const OUT = join(__dirname, '../src/assets/image/festival')
mkdirSync(OUT, { recursive: true })

const n = (value) => Math.round(value * 10) / 10
const randomFrom = (seed) => () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
}
const range = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('')
const gradient = (id, ...stops) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops.map((color, i) => `<stop offset="${n(i / (stops.length - 1))}" stop-color="${color}"/>`).join('')}</linearGradient>`
const put = (x, y, shape, scale = 1, turn = 0) => `<g transform="translate(${n(x)} ${n(y)})${turn ? ` rotate(${n(turn)})` : ''}${scale === 1 ? '' : ` scale(${n(scale * 10) / 10})`}">${shape}</g>`
const save = (name, width, height, body, { defs = '', attrs = '' } = {}) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" ${attrs}><style>.t{animation:t 2.4s ease-in-out infinite}.s{animation:s 4s ease-in-out infinite}@keyframes t{50%{opacity:.35}}@keyframes s{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(5deg)}}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style><defs>${defs}</defs>${body}</svg>\n`
    writeFileSync(join(OUT, `${name}.svg`), svg)
    console.log(name, `${n(svg.length / 1024)} KB`)
}
const TILE = 480
/** Dây võng: hai nhịp trong một ô, `t` chạy từ 0 tới 1 trong từng nhịp. */
const sag = (span, t, depth) => [span * 240 + t * 240, 4 + 4 * depth * t * (1 - t)]
const rope = (depth, stroke, width) => `<path d="M0 4Q120 ${4 + depth * 2} 240 4T480 4" fill="none" stroke="${stroke}" stroke-width="${width}"/>`.replace('T480 4', `Q360 ${4 + depth * 2} 480 4`)
const hill = (points, fill, height) => {
    let path = `M0 ${points[0]}`
    const step = 1440 / (points.length - 1)
    points.slice(1).forEach((y, i) => { path += `C${n(step * (i + 0.5))} ${points[i]} ${n(step * (i + 0.5))} ${y} ${n(step * (i + 1))} ${y}` })
    return `<path d="${path}V${height}H0Z" fill="${fill}"/>`
}
const star = (r, inner = 0.4) => `M${Array.from({ length: 10 }, (_, i) => {
    const radius = i % 2 ? r * inner : r
    return `${n(radius * Math.sin(i * Math.PI / 5))} ${n(-radius * Math.cos(i * Math.PI / 5))}`
}).join('L')}Z`

// ---------- Giáng sinh ----------
{
    const random = randomFrom(17)
    const colors = ['#E5283C', '#FFC93C', '#2F8FE8', '#F4F7FB']
    const needles = [0, 1].map((span) => range(56, (i) => {
        const [x, y] = sag(span, i / 56, 15)
        const long = 7 + random() * 4
        return range(3, (k) => {
            const angle = (-50 + k * 100 + random() * 60) * Math.PI / 180
            return `<path d="M${n(x)} ${n(y)}L${n(x + long * Math.sin(angle))} ${n(y + long * Math.cos(angle))}" stroke="${['#0B5C33', '#16804A', '#35A866'][k]}" stroke-width="2.4" stroke-linecap="round"/>`
        })
    })).join('')
    const bulb = (color, delay) => `<rect x="-2.4" y="0" width="4.8" height="4" rx="1" fill="#C99A2E"/><circle cy="10" r="6.6" fill="${color}"/><path d="M-3.4 8.4A4 4 0 0 1 0 5.6" stroke="#fff" stroke-width="1.7" stroke-linecap="round" fill="none" class="t" style="animation-delay:${delay}s"/>`
    const bow = '<path d="M0 0C-7 -9 -17 -8 -16 0C-17 8 -7 7 0 0C7 -9 17 -8 16 0C17 8 7 7 0 0Z" fill="#E5283C" stroke="#8E0F1F" stroke-width="1"/><path d="M-1 1L-8 17L-3 15L0 19L1 2M1 1L8 17L3 15" fill="#C41B30" stroke="#8E0F1F" stroke-width=".8"/><circle r="3.6" fill="#FF5A6A" stroke="#8E0F1F" stroke-width="1"/>'
    save('christmas-garland', TILE, 48, rope(15, '#0B5C33', 5) + needles
        + [0, 1].map((span) => [0.2, 0.4, 0.6, 0.8].map((t, i) => {
            const [x, y] = sag(span, t, 15)
            return put(x, y + 3, bulb(colors[(i + span) % 4], -i * 0.6))
        }).join('')).join('') + put(0, 9, bow) + put(240, 9, bow) + put(480, 9, bow))

    const pine = (h, lit) => {
        const w = h * 0.34
        const tiers = [[0, 0.42, 0.56], [0.22, 0.68, 0.8], [0.46, 0.94, 1]]
        const trunk = `<rect x="${n(-h * 0.04)}" y="${n(-h * 0.08)}" width="${n(h * 0.08)}" height="${n(h * 0.1)}" fill="#5A3518"/>`
        const body = tiers.slice().reverse().map(([from, to, wide]) => {
            const top = -h + h * from
            const bottom = -h + h * to
            const half = w * wide
            return `<path d="M0 ${n(top)}L${n(half)} ${n(bottom)}L${n(half * 0.5)} ${n(bottom - h * 0.03)}L${n(half * 0.25)} ${n(bottom + h * 0.02)}L0 ${n(bottom - h * 0.02)}Z" fill="#0E6339"/><path d="M0 ${n(top)}L${n(-half)} ${n(bottom)}L${n(-half * 0.5)} ${n(bottom - h * 0.03)}L${n(-half * 0.25)} ${n(bottom + h * 0.02)}L0 ${n(bottom - h * 0.02)}Z" fill="#1C8A50"/>`
                + `<path d="M0 ${n(top)}L${n(-half * 0.42)} ${n(top + (bottom - top) * 0.42)}L${n(-half * 0.12)} ${n(top + (bottom - top) * 0.34)}L${n(half * 0.12)} ${n(top + (bottom - top) * 0.44)}L${n(half * 0.42)} ${n(top + (bottom - top) * 0.42)}Z" fill="#fff"/>`
        }).join('')
        const lights = lit ? range(15, (i) => {
            const t = 0.2 + (i / 15) * 0.7
            return `<circle class="t" style="animation-delay:${n(-i * 0.37)}s" cx="${n((((i * 37) % 20) / 10 - 1) * w * t * 0.72)}" cy="${n(-h + h * t)}" r="${n(h * 0.017)}" fill="${colors[i % 3]}"/>`
        }) + `<path d="${star(h * 0.075)}" transform="translate(0 ${n(-h * 1.02)})" fill="#FFD23F" stroke="#D18A00"/>` : ''
        return trunk + body + lights
    }
    const gift = (w, h, box, ribbon) => `<rect x="${-w / 2}" y="${-h}" width="${w}" height="${h}" rx="3" fill="${box}"/><rect x="${-w / 2 - 3}" y="${-h - 5}" width="${w + 6}" height="${n(h * 0.28)}" rx="2.5" fill="${box}"/><rect x="${-w / 2 - 3}" y="${n(-h * 0.76)}" width="${w + 6}" height="3" fill="#000" opacity=".14"/><rect x="${-w * 0.09}" y="${-h - 5}" width="${n(w * 0.18)}" height="${h + 5}" fill="${ribbon}"/><path d="M0 ${-h - 5}C-6 ${-h - 22} -24 ${-h - 18} -15 ${-h - 6}ZM0 ${-h - 5}C6 ${-h - 22} 24 ${-h - 18} 15 ${-h - 6}Z" fill="${ribbon}"/>`
    const snowman = '<ellipse cy="-30" rx="38" ry="34" fill="#fff"/><path d="M12 -61A38 34 0 0 1 20 -2A60 50 0 0 0 12 -61Z" fill="#C9DDF0"/><circle cy="-84" r="26" fill="#fff"/><path d="M10 -108A26 26 0 0 1 12 -61A40 40 0 0 0 10 -108Z" fill="#C9DDF0"/><path d="M-26 -68C-10 -58 12 -58 26 -68L28 -58C12 -48 -12 -48 -28 -58Z" fill="#E5283C"/><path d="M12 -56L24 -26L12 -24L4 -54Z" fill="#C41B30"/><circle cx="-9" cy="-90" r="3" fill="#1B2A41"/><circle cx="8" cy="-90" r="3" fill="#1B2A41"/><path d="M-1 -85L-22 -79L-1 -78Z" fill="#FF8A1F"/><path d="M-20 -106H20L15 -138H-15Z" fill="#1B2A41"/><path d="M-19 -112H19L18 -119H-18Z" fill="#E5283C"/><path d="M-29 -106H29" stroke="#1B2A41" stroke-width="7" stroke-linecap="round"/><circle cy="-40" r="3.4" fill="#1B2A41"/><circle cy="-24" r="3.4" fill="#1B2A41"/><path d="M36 -44L66 -68M55 -59L58 -74M-36 -44L-64 -62M-54 -56L-66 -52" stroke="#6B4220" stroke-width="4" stroke-linecap="round"/>'
    save('christmas-scene', 1440, 320,
        hill([190, 130, 180, 120, 170, 140], '#D5E6F5', 320)
        + [[330, 188, 90], [388, 182, 118], [560, 176, 84], [700, 158, 96], [770, 152, 74], [930, 168, 88], [1010, 178, 110]].map(([x, y, h]) => put(x, y, `<g opacity=".5">${pine(h)}</g>`)).join('')
        + hill([225, 250, 200, 235, 205, 235], '#EAF3FB', 320)
        + put(95, 268, pine(232, true)) + put(232, 262, pine(150)) + put(1348, 262, pine(238, true)) + put(1216, 252, pine(142)) + put(1132, 246, pine(96))
        + hill([262, 280, 262, 282, 262, 272], '#FFFFFF', 320)
        + put(368, 290, snowman, 0.9) + put(168, 288, gift(54, 42, '#E5283C', '#FFD23F')) + put(222, 292, gift(38, 30, '#2F8FE8', '#fff')) + put(1268, 288, gift(50, 46, '#0E7A45', '#FFD23F')) + put(1212, 292, gift(42, 28, '#FFC93C', '#E5283C')),
        { attrs: 'preserveAspectRatio="xMidYMax slice"' })

    const arm = '<path d="M0 0V-21M0 -8L-5 -13M0 -8L5 -13M0 -14L-4 -18M0 -14L4 -18" />'
    save('christmas-fall', 48, 48, `<g transform="translate(24 24)" fill="none" stroke="#8FC1EA" stroke-width="2.6" stroke-linecap="round">${range(6, (i) => `<g transform="rotate(${i * 60})">${arm}</g>`)}</g>`)
    save('christmas-badge', 48, 40, '<path d="M6 30C8 12 24 2 38 10C46 15 45 22 44 26C40 20 36 18 33 19C36 24 37 28 37 31Z" fill="#E5283C" stroke="#8E0F1F" stroke-width="1.4"/><circle cx="43" cy="28" r="4.6" fill="#fff" stroke="#B9CBDD" stroke-width="1.2"/><rect x="2" y="27" width="38" height="9.5" rx="4.7" fill="#fff" stroke="#B9CBDD" stroke-width="1.2"/>')
}

// ---------- Tết ----------
const petals = (size, fill, edge, center, notch) => range(5, (i) => `<path transform="rotate(${i * 72})" d="${notch
    ? `M0 0C${n(-size * 0.62)} ${n(-size * 0.3)} ${n(-size * 0.5)} ${n(-size * 1.02)} ${n(-size * 0.1)} ${n(-size)}L0 ${n(-size * 0.86)}L${n(size * 0.1)} ${n(-size)}C${n(size * 0.5)} ${n(-size * 1.02)} ${n(size * 0.62)} ${n(-size * 0.3)} 0 0Z`
    : `M0 0C${n(-size * 0.66)} ${n(-size * 0.34)} ${n(-size * 0.5)} ${n(-size)} 0 ${n(-size)}C${n(size * 0.5)} ${n(-size)} ${n(size * 0.66)} ${n(-size * 0.34)} 0 0Z`}" fill="${fill}" stroke="${edge}" stroke-width=".8"/>`) + `<circle r="${n(size * 0.2)}" fill="${center}"/>`
const peach = (size) => petals(size, '#FF8FB8', '#D13A75', '#FFE27A', true)
const apricot = (size) => petals(size, '#FFD23F', '#D18A00', '#C8430F', false)
{
    const gold = '#FFC52E'
    const lantern = (w) => {
        const h = w * 0.8
        return `<path d="M0 0V6" stroke="${gold}" stroke-width="1.6"/><rect x="${n(-w * 0.24)}" y="5" width="${n(w * 0.48)}" height="3.4" fill="${gold}"/><ellipse cy="${n(8 + h / 2)}" rx="${n(w / 2)}" ry="${n(h / 2)}" fill="url(#lamp)"/><path d="M${n(-w * 0.22)} 8.4Q${n(-w * 0.36)} ${n(8 + h / 2)} ${n(-w * 0.22)} ${n(7.6 + h)}M${n(w * 0.22)} 8.4Q${n(w * 0.36)} ${n(8 + h / 2)} ${n(w * 0.22)} ${n(7.6 + h)}M0 8V${n(8 + h)}" fill="none" stroke="${gold}" stroke-width="1"/><rect x="${n(-w * 0.24)}" y="${n(6.8 + h)}" width="${n(w * 0.48)}" height="3.4" fill="${gold}"/><path d="M-3 ${n(10 + h)}v7M0 ${n(10 + h)}v10M3 ${n(10 + h)}v7" stroke="#E0202F" stroke-width="1.5"/>`
    }
    const lamp = '<radialGradient id="lamp"><stop offset="0" stop-color="#FF7A4D"/><stop offset=".6" stop-color="#E0202F"/><stop offset="1" stop-color="#A80A1C"/></radialGradient>'
    save('tet-garland', TILE, 60, rope(12, '#C8961E', 2)
        + [0, 1].map((span) => [0.14, 0.32, 0.5, 0.68, 0.86].map((t, i) => {
            const [x, y] = sag(span, t, 12)
            if (i % 2) return put(x, y + 1, `<g class="s" style="animation-delay:${-i}s">${lantern(24)}</g>`)
            return put(x, y, `<path d="M-9 0H9V15L0 21L-9 15Z" fill="#C8102E"/><path d="M-6 3H6V13.4L0 17.4L-6 13.4Z" fill="none" stroke="${gold}"/>`) + put(x, y + 9, i === 2 ? apricot(5.4) : peach(5.4))
        }).join('')).join('') + [0, 240, 480].map((x) => put(x, 7, peach(8.5)) + put(x + 9, 5, apricot(6)) + put(x - 9, 5, apricot(6))).join(''), { defs: lamp })

    /** Cây tự rẽ cành, hoa mọc ở các cành nhỏ. */
    const tree = (seed, flower, bark) => {
        const random = randomFrom(seed)
        let wood = ''
        let bloom = ''
        const grow = (x, y, angle, length, width) => {
            const bend = angle + (random() - 0.5) * 22
            const x2 = x + length * Math.sin(bend * Math.PI / 180)
            const y2 = y - length * Math.cos(bend * Math.PI / 180)
            wood += `<path d="M${n(x)} ${n(y)}Q${n((x + x2) / 2 + (random() - 0.5) * length * 0.3)} ${n((y + y2) / 2)} ${n(x2)} ${n(y2)}" stroke-width="${n(width)}"/>`
            if (length < 34) {
                const count = length < 20 ? 2 : 1
                for (let i = 0; i < count; i += 1) bloom += `<use href="#${flower}" transform="translate(${n(x2 + (random() - 0.5) * 16)} ${n(y2 + (random() - 0.5) * 16)}) rotate(${n(random() * 72)}) scale(${n(0.65 + random() * 0.45)})"/>`
            }
            if (length < 18) return
            const spread = 24 + random() * 16
            grow(x2, y2, bend - spread, length * (0.68 + random() * 0.1), width * 0.66)
            grow(x2, y2, bend + spread, length * (0.68 + random() * 0.1), width * 0.66)
        }
        grow(0, 0, 0, 62, 11)
        return `<g fill="none" stroke="${bark}" stroke-linecap="round">${wood}</g>${bloom}`
    }
    const pot = (body, trim) => `<path d="M-44 0H44L34 58H-34Z" fill="${body}"/><path d="M12 0H44L34 58H14Z" fill="#000" opacity=".14"/><rect x="-50" y="-8" width="100" height="14" rx="4" fill="${trim}"/><path d="M0 14L15 29L0 44L-15 29Z" fill="${trim}"/><path d="M0 20L9 29L0 38L-9 29Z" fill="${body}"/>`
    const cake = (w) => `<rect x="${-w / 2}" y="${-w * 0.62}" width="${w}" height="${n(w * 0.62)}" rx="5" fill="#2F7A33"/><path d="M${n(w * 0.12)} ${n(-w * 0.62)}H${w / 2 - 5}q5 0 5 5V-5q0 5 -5 5H${n(w * 0.12)}Z" fill="#1E5C27"/><path d="M${n(-w * 0.18)} ${n(-w * 0.62)}V0M${n(w * 0.18)} ${n(-w * 0.62)}V0M${-w / 2} ${n(-w * 0.31)}H${w / 2}" stroke="#F3D9A0" stroke-width="3"/><path d="M${-w / 2 + 6} ${n(-w * 0.48)}H${n(-w * 0.24)}" stroke="#6FBF5C" stroke-width="1.6"/>`
    const envelope = (turn) => `<g transform="rotate(${turn})"><rect x="-17" y="-56" width="34" height="56" rx="3" fill="#D8152B"/><path d="M-17 -53Q0 -34 17 -53V-56H-17Z" fill="#A80A1C"/><circle cy="-24" r="9.5" fill="${gold}"/><path d="M-3 -27H3V-21H-3Z" fill="#A80A1C"/></g>`
    const melon = '<ellipse cy="-27" rx="37" ry="28" fill="#1F7A3A"/><path d="M-24 -48Q-34 -27 -24 -6M-10 -54Q-17 -27 -10 0M10 -54Q17 -27 10 0M24 -48Q34 -27 24 -6" fill="none" stroke="#0C4A22" stroke-width="5"/><path d="M-13 -36L0 -49L13 -36L13 -18L0 -5L-13 -18Z" fill="#E0202F"/>' + put(0, -27, apricot(9))
    const burst = (x, y, r, color, delay) => put(x, y, `<g class="t" style="animation-delay:${delay}s">${range(16, (i) => `<path transform="rotate(${i * 22.5})" d="M0 ${n(-r * (i % 2 ? 0.3 : 0.42))}V${n(-r * (i % 2 ? 0.7 : 1))}" stroke="${color}" stroke-width="${i % 2 ? 2 : 3}" stroke-linecap="round"/><circle transform="rotate(${i * 22.5})" cy="${n(-r * (i % 2 ? 0.8 : 1.12))}" r="1.8" fill="${color}"/>`)}</g>`)
    // Sóng cát tường xếp vảy
    const scale = (x, y, r) => `<g transform="translate(${n(x)} ${n(y)})"><circle r="${r}" fill="#B80F26"/><circle r="${n(r * 0.9)}" fill="none" stroke="${gold}" stroke-width="2"/><circle r="${n(r * 0.64)}" fill="none" stroke="${gold}" stroke-width="2"/><circle r="${n(r * 0.38)}" fill="none" stroke="${gold}" stroke-width="2"/><circle r="${n(r * 0.14)}" fill="${gold}"/></g>`
    const waves = [0, 1, 2].map((row) => range(26, (i) => scale(i * 60 - (row % 2 ? 30 : 0), 292 + row * 20, 32))).join('')
    save('tet-scene', 1440, 320,
        burst(470, 74, 46, '#F0A81E', 0) + burst(640, 130, 30, '#E0405E', -0.9) + burst(985, 66, 40, '#E0405E', -1.5) + burst(850, 128, 26, '#F0A81E', -0.4)
        + put(150, 226, tree(23, 'peach', '#5B2E17')) + put(1290, 226, tree(41, 'apricot', '#5B2E17'))
        + put(150, 226, pot('#C8102E', gold)) + put(1290, 226, pot('#C8102E', gold))
        + put(300, 284, cake(76)) + put(300, 237, cake(64)) + put(392, 284, envelope(-14)) + put(412, 284, envelope(10))
        + put(1130, 284, melon) + put(1044, 284, envelope(-10)) + put(1064, 284, envelope(12)) + waves,
        { defs: `<g id="peach">${peach(10)}</g><g id="apricot">${apricot(10)}</g>`, attrs: 'preserveAspectRatio="xMidYMax slice"' })
    save('tet-fall', 40, 40, put(20, 22, peach(17)))
    save('tet-fall-2', 40, 40, put(20, 22, apricot(17)))
    save('tet-badge', 48, 40, put(29, 16, peach(14), 1, -8) + put(13, 27, apricot(10), 1, 14))
}

// ---------- Trung thu ----------
{
    const gold = '#FFC94A'
    const starLamp = (r, a, b) => `<path d="M0 ${-r - 8}V${-r}" stroke="${gold}" stroke-width="1.6"/><circle r="${n(r * 1.04)}" fill="none" stroke="${gold}" stroke-width="1.8"/><path d="${star(r)}" fill="${a}" stroke="${gold}" stroke-width="1.4" stroke-linejoin="round"/>${range(5, (i) => `<path transform="rotate(${i * 72})" d="M0 0V${-r}L${n(r * 0.235)} ${n(-r * 0.324)}Z" fill="${b}"/>`)}<circle r="${n(r * 0.17)}" fill="#FFF2B8"/><path d="M-4 ${n(r + 2)}l-3 9M0 ${n(r + 2)}v11M4 ${n(r + 2)}l3 9" stroke="#FF6B5A" stroke-width="1.6" stroke-linecap="round"/>`
    const round = (w, color, dark) => `<rect x="${n(-w * 0.22)}" y="0" width="${n(w * 0.44)}" height="3.4" fill="${gold}"/><ellipse cy="${n(3 + w * 0.42)}" rx="${n(w / 2)}" ry="${n(w * 0.42)}" fill="${color}"/><path d="M${n(-w * 0.2)} 3Q${n(-w * 0.4)} ${n(3 + w * 0.42)} ${n(-w * 0.2)} ${n(3 + w * 0.84)}M${n(w * 0.2)} 3Q${n(w * 0.4)} ${n(3 + w * 0.42)} ${n(w * 0.2)} ${n(3 + w * 0.84)}M0 3V${n(3 + w * 0.84)}" fill="none" stroke="${dark}" stroke-width="1.2"/><rect x="${n(-w * 0.22)}" y="${n(1.4 + w * 0.84)}" width="${n(w * 0.44)}" height="3.4" fill="${gold}"/><path d="M0 ${n(5 + w * 0.84)}v8" stroke="#FF6B5A" stroke-width="2"/>`
    save('midautumn-garland', TILE, 60, rope(12, '#C99A2E', 2)
        + [0, 1].map((span) => [0.12, 0.31, 0.5, 0.69, 0.88].map((t, i) => {
            const [x, y] = sag(span, t, 12)
            if (i === 2) return put(x, y + 20, `<g class="s">${starLamp(12, '#FF5A4D', '#D3283A')}</g>`)
            return put(x, y, `<g class="s" style="animation-delay:${-i}s">${round(21, ...[['#FF9F2E', '#C4610A'], ['#4CC3A5', '#1F806A'], [], ['#F2557A', '#A81E45'], ['#8F7BFF', '#5341BE']][i])}</g>`)
        }).join('')).join(''))

    const cloud = (w, color) => `<path d="M${-w / 2} 0H${w / 2}C${n(w * 0.62)} 0 ${n(w * 0.62)} ${n(-w * 0.14)} ${n(w * 0.46)} ${n(-w * 0.14)}C${n(w * 0.44)} ${n(-w * 0.3)} ${n(w * 0.18)} ${n(-w * 0.34)} ${n(w * 0.1)} ${n(-w * 0.2)}C${n(w * 0.02)} ${n(-w * 0.32)} ${n(-w * 0.24)} ${n(-w * 0.3)} ${n(-w * 0.24)} ${n(-w * 0.15)}C${n(-w * 0.44)} ${n(-w * 0.22)} ${n(-w * 0.62)} 0 ${-w / 2} 0Z" fill="${color}"/>`
    const house = (w, h, roof) => `<rect x="${-w / 2}" y="${-h}" width="${w}" height="${h}" fill="#1D1450"/><path d="M${n(-w * 0.72)} ${-h}Q${n(-w * 0.5)} ${n(-h - 8)} ${n(-w * 0.36)} ${n(-h - 30)}H${n(w * 0.36)}Q${n(w * 0.5)} ${n(-h - 8)} ${n(w * 0.72)} ${-h}Z" fill="${roof}"/><rect class="t" x="${n(-w * 0.3)}" y="${n(-h * 0.7)}" width="${n(w * 0.2)}" height="${n(h * 0.34)}" fill="#FFC94A"/><rect x="${n(w * 0.1)}" y="${n(-h * 0.7)}" width="${n(w * 0.2)}" height="${n(h * 0.34)}" fill="#FFC94A"/>`
    const rabbit = '<path d="M-6 0C-26 0 -34 -14 -28 -28C-22 -42 -4 -42 6 -34C4 -44 10 -54 20 -54C32 -54 38 -44 34 -36C32 -31 27 -29 22 -28C28 -18 26 -4 18 0Z" fill="#FFF4DC"/><path d="M14 -52C6 -66 4 -82 9 -86C15 -88 20 -72 20 -54ZM22 -54C20 -70 26 -84 32 -83C37 -80 33 -64 28 -52Z" fill="#FFF4DC"/><path d="M12 -58C8 -68 8 -76 10 -79C14 -76 16 -66 16 -58Z" fill="#FFB8A8"/><circle cx="25" cy="-43" r="2.4" fill="#2A1B66"/><circle cx="-28" cy="-10" r="7.5" fill="#fff"/>'
    const mooncake = (w) => `<path d="M${-w / 2} ${n(-w * 0.34)}V-6Q0 12 ${w / 2} -6V${n(-w * 0.34)}Z" fill="#A85A17"/>${range(7, (i) => `<path d="M${n(-w / 2 + (i + 0.5) * w / 7)} ${n(-w * 0.3)}V${n(-2 + (i > 0 && i < 6 ? 3 : -2))}" stroke="#7D3D0B" stroke-width="2"/>`)}<ellipse cy="${n(-w * 0.34)}" rx="${w / 2}" ry="${n(w * 0.17)}" fill="#E0963C"/><ellipse cy="${n(-w * 0.34)}" rx="${n(w * 0.38)}" ry="${n(w * 0.12)}" fill="none" stroke="#A85A17" stroke-width="2"/><g transform="translate(0 ${n(-w * 0.34)}) scale(1 .42)"><path d="${star(w * 0.24, 0.55)}" fill="#A85A17"/></g>`
    const carp = '<path d="M-46 0C-30 -28 14 -30 38 -4L62 -22Q56 0 64 20L38 6C16 28 -30 26 -46 0Z" fill="#FF6B3D" stroke="#FFC94A" stroke-width="2"/><path d="M-22 -18Q-12 0 -22 18" fill="none" stroke="#FFC94A" stroke-width="2.4"/><path d="M-8 -14Q2 -5 -8 3Q2 10 -8 16M8 -14Q18 -5 8 3Q18 9 8 14" fill="none" stroke="#FFD98A" stroke-width="2"/><circle cx="-31" cy="-5" r="4.4" fill="#fff"/><circle cx="-32" cy="-5" r="2.2" fill="#2A1B66"/><path d="M-4 -22L8 -38L20 -20Z" fill="#FF9F2E"/><path d="M0 -30V-56" stroke="#C99A2E" stroke-width="2"/>'
    save('midautumn-scene', 1440, 320,
        hill([200, 150, 190, 140, 185, 150], '#33237F', 320)
        + put(560, 172, cloud(170, '#4A379E')) + put(880, 206, cloud(150, '#4A379E'))
        + hill([232, 246, 214, 238, 210, 236], '#281A69', 320)
        + put(300, 254, house(76, 50, '#7A2440')) + put(382, 250, house(56, 38, '#5B2B7F')) + put(1108, 246, house(62, 40, '#5B2B7F')) + put(1190, 252, house(84, 56, '#7A2440'))
        + hill([276, 284, 268, 280, 266, 280], '#1A1048', 320)
        + put(110, 150, starLamp(48, '#FF5A4D', '#D3283A')) + `<path d="M110 205V296" stroke="#C99A2E" stroke-width="3"/>`
        + put(1330, 176, carp, 1.1) + `<path d="M1330 200V296" stroke="#C99A2E" stroke-width="3"/>`
        + put(210, 290, rabbit) + put(1250, 290, `<g transform="scale(-1 1)">${rabbit}</g>`)
        + put(486, 294, mooncake(74)) + put(562, 298, mooncake(54)) + put(1010, 294, mooncake(70)),
        { attrs: 'preserveAspectRatio="xMidYMax slice"' })
    save('midautumn-fall', 40, 48, `<path d="M9 8H31L36 38H4Z" fill="url(#warm)"/><ellipse cx="20" cy="8" rx="11" ry="3" fill="#FFE9A8"/><ellipse cx="20" cy="38" rx="16" ry="4" fill="#D9620F"/><ellipse cx="20" cy="37.6" rx="6" ry="1.8" fill="#FFF6C9"/>`, { defs: gradient('warm', '#FFD56B', '#FF8A2B') })
    save('midautumn-badge', 40, 40, put(20, 21, starLamp(15, '#FF5A4D', '#D3283A')))
}
