/**
 * Vẽ các khung avatar thành SVG trong src/assets/image/frames. Sửa hình ở đây rồi chạy: node scripts/build-frames.js
 * Mọi khung cùng cỡ 240 x 240, chừa lỗ tròn bán kính 80 ở giữa cho avatar (xem Components/AvatarFrame).
 */
const { mkdirSync, writeFileSync } = require('fs')
const { join } = require('path')

const OUT = join(__dirname, '../src/assets/image/frames')
const C = 120
const HOLE = 80

// --- Công cụ hình học ---
const round = (value) => Math.round(value * 10) / 10
const rad = (deg) => (deg * Math.PI) / 180
/** Điểm ở góc `deg` (0 là đỉnh, đi theo chiều kim đồng hồ), cách tâm `r`. */
const at = (deg, r) => [round(C + r * Math.sin(rad(deg))), round(C - r * Math.cos(rad(deg)))]
const p = (deg, r) => at(deg, r).join(' ')
const poly = (points, attrs) => `<path d="M${points.map(([deg, r]) => p(deg, r)).join('L')}Z" ${attrs}/>`
const times = (count, draw) => Array.from({ length: count }, (_, i) => draw(i, (360 / count) * i)).join('')
/** Dãy số giả ngẫu nhiên cố định, để chạy lại vẫn ra đúng hình cũ. */
const randomFrom = (seed) => () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
}
const ring = (r, width, stroke, extra = '') => `<circle cx="${C}" cy="${C}" r="${r}" fill="none" stroke="${stroke}" stroke-width="${width}" ${extra}/>`
const gradient = (id, stops, attrs = 'x1="0" y1="0" x2="0" y2="1"') => `<linearGradient id="${id}" ${attrs}>${stops.map(([offset, color]) => `<stop offset="${offset}" stop-color="${color}"/>`).join('')}</linearGradient>`
/** Gradient tỏa từ tâm khung, `stops` tính theo bán kính thật. */
const radial = (id, r, stops) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${C}" cy="${C}" r="${r}">${stops.map(([at_, color, opacity = 1]) => `<stop offset="${round((at_ / r) * 1000) / 1000}" stop-color="${color}" stop-opacity="${opacity}"/>`).join('')}</radialGradient>`
const spark = (x, y, size, fill, attrs = '') => `<path d="M${x} ${y - size}L${x + size * 0.18} ${y - size * 0.18}L${x + size} ${y}L${x + size * 0.18} ${y + size * 0.18}L${x} ${y + size}L${x - size * 0.18} ${y + size * 0.18}L${x - size} ${y}L${x - size * 0.18} ${y - size * 0.18}Z" fill="${fill}" ${attrs}/>`

/** Cỡ nhỏ (danh sách, khung chat) thì đứng yên và bỏ chi tiết li ti: nhìn vẫn rõ mà không tốn máy. */
const STYLE = `
.spin{animation:spin var(--t,24s) linear infinite;transform-origin:${C}px ${C}px}
.back{animation-direction:reverse}
.pulse{animation:pulse var(--t,2.4s) ease-in-out infinite;animation-delay:var(--d,0s)}
.twinkle{animation:twinkle var(--t,2.6s) ease-in-out infinite;animation-delay:var(--d,0s);transform-box:fill-box;transform-origin:center}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes pulse{50%{opacity:.35}}
@keyframes twinkle{0%,60%,100%{transform:scale(0)}30%{transform:scale(1)}}
`
const STILL = `@media (max-width:80px){*{animation:none!important}.fine{display:none}}@media (prefers-reduced-motion:reduce){*{animation:none!important}}`

const save = (name, { defs, style = '', body }) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><style>${(STYLE + style + STILL).replace(/\n/g, '')}</style><defs>${defs}</defs>${body}</svg>\n`
    writeFileSync(join(OUT, `${name}.svg`), svg)
    console.log(name, `${round(svg.length / 1024)} KB`)
}
mkdirSync(OUT, { recursive: true })

// --- Kim: vòng kiếm thép, viền vàng ---
{
    // Lưỡi kiếm hai mặt sáng tối, sống kiếm ở giữa nên trông sắc
    const blade = (deg, tip, half) => poly([[deg - half, 90], [deg - half * 0.62, tip - 13], [deg, tip], [deg, 86]], 'fill="url(#light)"')
        + poly([[deg + half, 90], [deg + half * 0.62, tip - 13], [deg, tip], [deg, 86]], 'fill="url(#dark)"')
        + `<path d="M${p(deg, 92)}L${p(deg, tip)}" stroke="#fff" stroke-width="1"/>`
    const guard = (deg) => poly([[deg - 9, 97], [deg, 103], [deg + 9, 97], [deg + 6, 91], [deg - 6, 91]], 'fill="url(#gold)" stroke="#6b4300" stroke-width="1"')
        + poly([[deg, 101], [deg + 2.6, 96.5], [deg, 92], [deg - 2.6, 96.5]], 'fill="#e8fbff" stroke="#3b88b5" stroke-width=".8"')
    save('metal', {
        defs: radial('sun', 113, [[88, '#8a5200'], [98, '#f2b632'], [112, '#fff6c4']]) + radial('light', 120, [[84, '#8fa0b6'], [100, '#ffffff'], [119, '#dfe9f5']]) + radial('dark', 120, [[84, '#1c2636'], [102, '#66788f'], [119, '#aebccd']])
            + gradient('gold', [[0, '#fff3b0'], [0.45, '#f2b632'], [1, '#8a5200']]) + gradient('steel', [[0, '#f7fbff'], [0.35, '#8797ac'], [0.5, '#e6eef8'], [0.75, '#46546a'], [1, '#c5d0de']], 'x1="0" y1="0" x2="1" y2="1"'),
        body: times(8, (i, deg) => blade(deg + 11.25 + (i % 2) * 22.5, 107, 4.6))
            // Nan quạt bằng vàng lót sau lưỡi kiếm
            + times(8, (i, deg) => poly([[deg + 15, 90], [deg + 22.5, 112], [deg + 30, 90]], 'fill="url(#sun)" stroke="#5a3300" stroke-width=".8"'))
            + times(4, (i, deg) => blade(deg + 45, 117, 8))
            + times(4, (i, deg) => blade(deg, 119.8, 9.5))
            + ring(87, 13, '#141c29') + ring(87, 10.5, 'url(#steel)') + ring(92.4, 3, 'url(#gold)') + ring(81.4, 3, 'url(#gold)')
            + `<g class="fine">${times(48, (i, deg) => `<path d="M${p(deg, 84)}L${p(deg + 3, 90)}" stroke="#1c2636" stroke-opacity=".45" stroke-width="1"/>`)}</g>`
            + times(4, (i, deg) => guard(deg))
            // Vệt sáng chạy quanh vành thép
            + `<g class="spin" style="--t:3.6s">${[0, 273.3].map((from) => ring(87, 8.4, '#fff', `stroke-dasharray="15 531.6" stroke-dashoffset="${-from}" opacity=".75"`) + ring(87, 8.4, '#fff', `stroke-dasharray="5 541.6" stroke-dashoffset="${-from - 19}" opacity=".5"`)).join('')}</g>`
            + `<g class="fine">${[[0, 112, 11, 0], [90, 111, 9, 0.7], [180, 112, 10, 1.4], [270, 111, 9, 2], [45, 104, 7, 1], [225, 104, 7, 0.3]]
                .map(([deg, r, size, delay]) => spark(...at(deg, r), size, '#fff', `class="twinkle" style="--d:${delay}s"`)).join('')}</g>`,
    })
}

// --- Mộc: hai cành xoắn vào nhau, lá nhọn hai mặt ---
{
    const wave = (phase, base, amp, count) => Array.from({ length: 121 }, (_, i) => p(i * 3, base + amp * Math.sin(rad(i * 3 * count) + phase)))
    const branch = (phase, color, width) => `<path d="M${wave(phase, 88, 4.6, 9).join('L')}Z" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round"/>`
    // `lean` là góc nghiêng của lá so với phương ra ngoài
    const leaf = (deg, r, length, lean, tone, delay) => {
        const [x, y] = at(deg, r)
        const w = length * 0.27
        return `<g transform="translate(${x} ${y}) rotate(${round(deg + lean)})"><g class="sway" style="--d:${delay}s"><path d="M0 0C${-w * 1.5} ${-length * 0.3} ${-w} ${-length * 0.7} 0 ${-length}L0 0Z" fill="url(#${tone}a)"/><path d="M0 0C${w * 1.5} ${-length * 0.3} ${w} ${-length * 0.7} 0 ${-length}L0 0Z" fill="url(#${tone}b)"/><path d="M0 0V${-length * 0.9}" stroke="#eaffc2" stroke-width="1" opacity=".8"/><path class="fine" d="M0 ${-length * 0.3}L${-w * 0.8} ${-length * 0.48}M0 ${-length * 0.3}L${w * 0.8} ${-length * 0.48}M0 ${-length * 0.52}L${-w * 0.62} ${-length * 0.68}M0 ${-length * 0.52}L${w * 0.62} ${-length * 0.68}" stroke="#eaffc2" stroke-width=".7" opacity=".5"/></g></g>`
    }
    const random = randomFrom(11)
    save('wood', {
        style: '.sway{animation:sway 3.6s ease-in-out infinite;animation-delay:var(--d)}@keyframes sway{50%{transform:rotate(9deg)}}.rise{animation:rise 4s ease-in infinite;animation-delay:var(--d)}@keyframes rise{0%{transform:translateY(8px);opacity:0}30%{opacity:1}100%{transform:translateY(-26px);opacity:0}}',
        defs: gradient('la', [[0, '#b8f04a'], [1, '#2f9e2c']]) + gradient('lb', [[0, '#4fbf32'], [1, '#0d5c22']])
            + gradient('da', [[0, '#3fb53a'], [1, '#0c5a26']]) + gradient('db', [[0, '#1b7c2c'], [1, '#053a19']]),
        body: times(12, (i, deg) => leaf(deg + 15, 90, 27, 52, 'd', -i * 0.4))
            + times(12, (i, deg) => leaf(deg, 91, i % 3 ? 25 : 31, 26, 'l', -i * 0.3))
            + branch(0, '#2b1509', 9) + branch(Math.PI, '#2b1509', 9)
            + branch(0, '#8a4f22', 6) + branch(Math.PI, '#6b3a17', 6)
            + branch(0.25, '#d99a55', 1.6) + branch(Math.PI + 0.25, '#b97b3f', 1.4)
            + ring(80.6, 2, '#7bea3f', 'class="pulse"')
            + times(6, (i, deg) => leaf(deg + 38, 84, 19, -48, 'l', -i * 0.5))
            // Nụ sáng ở chỗ hai cành giao nhau
            + times(6, (i, deg) => {
                const [x, y] = at(deg + 20, 88)
                return `<circle cx="${x}" cy="${y}" r="5" fill="#0c5a26"/><circle cx="${x}" cy="${y}" r="3.4" fill="#d8ff6b"/><circle cx="${x - 1}" cy="${y - 1}" r="1.2" fill="#fff"/>`
            })
            + `<g class="fine">${times(10, (i) => {
                const [x, y] = at(i * 36 + 12 * random(), 92 + 14 * random())
                return `<circle class="rise" style="--d:${round(-random() * 4)}s" cx="${x}" cy="${y}" r="${round(1.4 + random() * 1.4)}" fill="#e6ff8a"/>`
            })}</g>`,
    })
}

// --- Thủy: các ngọn sóng cuộn đuổi nhau ---
{
    /** Một vòng sóng, ngọn nào cũng nhọn như vuốt. */
    const crest = (count, base, height, shift) => {
        const step = 360 / count
        let path = `M${p(shift, base)}`
        for (let i = 0; i < count; i += 1) {
            const a = shift + i * step
            // Lưng sóng dốc lên, đổ nhọn về phía trước rồi khoét sâu xuống bụng sóng
            path += `C${p(a + step * 0.42, base + height * 0.06)} ${p(a + step * 0.62, base + height * 0.98)} ${p(a + step * 1.34, base + height)}`
                + `C${p(a + step * 1.02, base + height * 0.84)} ${p(a + step * 0.78, base + height * 0.42)} ${p(a + step, base)}`
        }
        return `${path}Z`
    }
    const hole = `M${C - HOLE} ${C}a${HOLE} ${HOLE} 0 1 0 ${HOLE * 2} 0a${HOLE} ${HOLE} 0 1 0 ${-HOLE * 2} 0Z`
    const layer = (count, base, height, shift, fill, edge, width) => `<path d="${crest(count, base, height, shift)}${hole}" fill="${fill}" fill-rule="evenodd"/><path d="${crest(count, base, height, shift)}" fill="none" stroke="${edge}" stroke-width="${width}" stroke-linejoin="round"/>`
    const random = randomFrom(5)
    save('water', {
        style: '.drop{animation:drop 2.8s ease-out infinite;animation-delay:var(--d)}@keyframes drop{0%{transform:scale(.86);opacity:0}25%{opacity:1}100%{transform:scale(1.06);opacity:0}}.drop{transform-origin:120px 120px}',
        defs: radial('deep', 120, [[80, '#02143f'], [98, '#0a3fa8'], [118, '#2b8cf0']]) + radial('mid', 120, [[80, '#0739a6'], [96, '#0f86e8'], [112, '#6fe0ff']]) + radial('top', 110, [[80, '#0a63d6'], [90, '#23b7f7'], [103, '#d9fbff']]),
        body: `<g class="spin" style="--t:26s">${layer(10, 90, 29.5, 0, 'url(#deep)', '#8fd3ff', 1.6)}</g>`
            + `<g class="spin" style="--t:17s">${layer(12, 86, 23, 12, 'url(#mid)', '#e3fbff', 1.8)}</g>`
            + `<g class="spin" style="--t:11s">${layer(14, 82, 16, 6, 'url(#top)', '#ffffff', 1.6)}</g>`
            + ring(81, 3, '#02205e') + ring(81, 1.4, '#7ff0ff', 'class="pulse"')
            + `<g class="fine">${times(16, (i, deg) => {
                const [x, y] = at(deg + 14 * random(), 104 + 12 * random())
                return `<circle class="drop" style="--d:${round(-random() * 2.8)}s" cx="${x}" cy="${y}" r="${round(1.3 + random() * 2)}" fill="#e9fdff"/>`
            })}</g>`,
    })
}

// --- Hỏa: ba lớp lưỡi lửa so le, ngọn nào cũng nhọn ---
{
    /** Lưỡi lửa uốn chữ S, `lean` là độ xiên của ngọn (độ). */
    const tongue = (deg, half, base, tip, lean) => `<path d="M${p(deg - half, base)}C${p(deg - half * 1.15, base + (tip - base) * 0.45)} ${p(deg - half * 0.1 + lean * 0.2, base + (tip - base) * 0.5)} ${p(deg + lean, tip)}C${p(deg + half * 0.55 + lean * 0.7, base + (tip - base) * 0.62)} ${p(deg + half * 1.35, base + (tip - base) * 0.42)} ${p(deg + half, base)}Z"/>`
    const layer = (count, half, base, tips, lean, fill, shift, time) => `<g fill="${fill}">${times(count, (i, deg) => `<g class="lick" style="--t:${round(time + (i % 3) * 0.17)}s;--d:${round(-i * 0.29)}s">${tongue(deg + shift, half, base, tips[i % tips.length], lean)}</g>`)}</g>`
    const random = randomFrom(29)
    save('fire', {
        style: '.lick{transform-origin:120px 120px;animation:lick var(--t) ease-in-out infinite alternate;animation-delay:var(--d)}@keyframes lick{0%{transform:scale(.95) rotate(-1.6deg)}50%{transform:scale(1.005) rotate(1.2deg)}100%{transform:scale(.97) rotate(2.6deg)}}.ember{animation:ember 2.6s ease-out infinite;animation-delay:var(--d)}@keyframes ember{0%{transform:translateY(10px);opacity:0}20%{opacity:1}100%{transform:translateY(-34px);opacity:0}}',
        defs: radial('red', 120, [[82, '#ff3b0a'], [100, '#d50f0f'], [119, '#7a0220']]) + radial('orange', 116, [[82, '#ffd21f'], [96, '#ff7a00'], [112, '#ff2d00']]) + radial('yellow', 106, [[80, '#ffffff'], [89, '#fff176'], [103, '#ffb300']]),
        body: ring(90, 18, '#3d0312')
            + layer(19, 9, 86, [119, 103, 112, 119, 107, 115, 101], 13, 'url(#red)', 0, 0.8)
            + layer(21, 8, 84, [111, 97, 105, 114, 100, 107], 11, 'url(#orange)', 5, 0.62)
            + layer(25, 6.4, 82, [101, 92, 97, 90], 8, 'url(#yellow)', 2, 0.5)
            + ring(81.5, 4, '#4a0410') + ring(81.5, 1.8, '#ffe26b', 'class="pulse" style="--t:.9s"')
            + `<g class="fine">${times(14, (i, deg) => {
                const [x, y] = at(deg + 16 * random(), 98 + 12 * random())
                const s = round(1.6 + random() * 1.8)
                return `<path class="ember" style="--d:${round(-random() * 2.6)}s" d="M${x} ${round(y - s * 1.6)}L${round(x + s)} ${y}L${x} ${round(y + s * 1.6)}L${round(x - s)} ${y}Z" fill="${random() > 0.5 ? '#ffe680' : '#ff9a1f'}"/>`
            })}</g>`,
    })
}

// --- Thổ: đá tảng nứt, nham thạch bên trong, tinh thể hổ phách ---
{
    const random = randomFrom(73)
    const slabs = 14
    const step = 360 / slabs
    const rock = (i) => {
        const a = i * step + 0.9
        const b = (i + 1) * step - 0.9
        const top = 104 + random() * 9
        const peak = a + (b - a) * (0.3 + random() * 0.4)
        const left = 97 + random() * 5
        const right = 97 + random() * 5
        const ridge = [peak + 1.5, 91 + random() * 4]
        const out = 'stroke="#1d0f06" stroke-width="1.2" stroke-linejoin="round"'
        return poly([[a, 83], [a, left], [peak, top], ridge], `fill="url(#lit)" ${out}`)
            + poly([ridge, [peak, top], [b, right], [b, 83]], `fill="url(#shade)" ${out}`)
            + poly([[a, 83], ridge, [b, 83]], `fill="#6a4423" ${out}`)
            + `<path class="fine" d="M${p(a + 3, 95)}L${p(a + 6, 91)}L${p(a + 5, 87)}M${p(b - 4, 97)}L${p(b - 6, 93)}" fill="none" stroke="#1d0f06" stroke-width="1" opacity=".6"/>`
    }
    const crystal = (deg, tip, half) => poly([[deg - half, 92], [deg - half * 0.8, tip - 9], [deg - half * 0.1, tip], [deg, 90]], 'fill="url(#amber)" stroke="#5a2a00" stroke-width="1"')
        + poly([[deg, 90], [deg - half * 0.1, tip], [deg + half * 0.8, tip - 11], [deg + half, 92]], 'fill="url(#amberdark)" stroke="#5a2a00" stroke-width="1"')
        + `<path d="M${p(deg - half * 0.55, 96)}L${p(deg - half * 0.45, tip - 8)}" stroke="#fffbe0" stroke-width="1.4" opacity=".9"/>`
    const cluster = (deg) => crystal(deg - 8, 110, 4.5) + crystal(deg + 8.5, 108, 4.5) + crystal(deg, 119.5, 6)
    save('earth', {
        style: '.bob{animation:bob 3.4s ease-in-out infinite;animation-delay:var(--d)}@keyframes bob{50%{transform:translateY(-5px) rotate(4deg)}}.bob{transform-box:fill-box;transform-origin:center}',
        defs: radial('lit', 114, [[83, '#8a5a2e'], [100, '#d9a25c'], [113, '#ffe0a3']]) + radial('shade', 114, [[83, '#3b2210'], [100, '#7a4d24'], [113, '#b0763a']])
            + radial('amber', 120, [[90, '#ff9d00'], [106, '#ffd84a'], [119, '#fffbd6']]) + radial('amberdark', 120, [[90, '#a34700'], [106, '#f08a00'], [119, '#ffd55c']])
            + radial('lava', 104, [[80, '#fff2a0'], [88, '#ff9a00'], [103, '#e03a00']]),
        body: ring(91, 20, 'url(#lava)', 'class="pulse" style="--t:2s"')
            + times(slabs, (i) => rock(i))
            + ring(81.5, 4, '#241206') + ring(81.5, 1.6, '#ffb52e', 'class="pulse" style="--t:2s"')
            + [0, 90, 180, 270].map(cluster).join('')
            + `<g class="fine">${[[33, 114], [57, 112], [122, 114], [150, 113], [212, 113], [238, 114], [302, 112], [327, 114]].map(([deg, r], i) => {
                const [x, y] = at(deg, r)
                const s = 3 + (i % 3)
                return `<g class="bob" style="--d:${round(-i * 0.45)}s"><path d="M${x} ${y - s}L${x + s} ${y - s * 0.2}L${x + s * 0.5} ${y + s}L${x - s * 0.7} ${y + s * 0.7}L${x - s} ${y - s * 0.3}Z" fill="#c98d47" stroke="#1d0f06" stroke-width="1"/><path d="M${x} ${y - s}L${x + s} ${y - s * 0.2}L${x} ${y}Z" fill="#ffe0a3"/></g>`
            }).join('')}</g>`,
    })
}

// --- Tết: vành sơn son thếp vàng, đào mai và đèn lồng ---
{
    const flower = (deg, r, size, tone, turn = 0) => {
        const [x, y] = at(deg, r)
        const petal = tone === 'dao'
            ? `<path d="M0 0C${-size * 0.62} ${-size * 0.3} ${-size * 0.5} ${-size * 1.02} ${-size * 0.1} ${-size}L0 ${-size * 0.86}L${size * 0.1} ${-size}C${size * 0.5} ${-size * 1.02} ${size * 0.62} ${-size * 0.3} 0 0Z" fill="url(#dao)" stroke="#a3124a" stroke-width=".9"/>`
            : `<path d="M0 0C${-size * 0.66} ${-size * 0.34} ${-size * 0.5} ${-size} 0 ${-size}C${size * 0.5} ${-size} ${size * 0.66} ${-size * 0.34} 0 0Z" fill="url(#mai)" stroke="#a86400" stroke-width=".9"/>`
        return `<g transform="translate(${x} ${y}) rotate(${turn})">${[0, 72, 144, 216, 288].map((a) => `<g transform="rotate(${a})">${petal}</g>`).join('')}`
            + `${[0, 60, 120, 180, 240, 300].map((a) => `<path class="fine" transform="rotate(${a + 20})" d="M0 0V${-size * 0.46}" stroke="${tone === 'dao' ? '#fff0a8' : '#b3330e'}" stroke-width=".9"/>`).join('')}<circle r="${round(size * 0.17)}" fill="${tone === 'dao' ? '#ffd23f' : '#d1430f'}"/></g>`
    }
    const leaf = (deg, r, length, turn) => `<path transform="translate(${at(deg, r).join(' ')}) rotate(${turn})" d="M0 0C${-length * 0.3} ${-length * 0.4} ${-length * 0.16} ${-length * 0.8} 0 ${-length}C${length * 0.16} ${-length * 0.8} ${length * 0.3} ${-length * 0.4} 0 0Z" fill="#3fa535" stroke="#0f4d1a" stroke-width=".9"/>`
    const lantern = (deg, delay) => {
        const [x, y] = at(deg, 90)
        return `<g transform="translate(${x} ${y})"><g class="swing" style="--d:${delay}s"><path d="M0 0V9" stroke="#ffd257" stroke-width="1.6"/><path d="M-6 9H6V12.5H-6Z" fill="url(#gold)" stroke="#7a3d00" stroke-width=".7"/><ellipse cx="0" cy="22" rx="13.5" ry="10.5" fill="url(#lamp)" stroke="#6b0010" stroke-width="1"/><path d="M-6 13C-9 18 -9 26 -6 31M6 13C9 18 9 26 6 31M0 12V32" fill="none" stroke="#ffcf4d" stroke-width="1"/><path d="M-6 31.5H6V35H-6Z" fill="url(#gold)" stroke="#7a3d00" stroke-width=".7"/><path d="M-3 35V43M0 35V46M3 35V43" stroke="#ff4a3d" stroke-width="1.5"/></g></g>`
    }
    save('tet', {
        style: '.swing{animation:swing 3s ease-in-out infinite;animation-delay:var(--d)}@keyframes swing{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}.fall{animation:fall 5s linear infinite;animation-delay:var(--d)}@keyframes fall{0%{transform:translate(0,-14px) rotate(0);opacity:0}15%{opacity:1}80%{opacity:1}100%{transform:translate(12px,70px) rotate(260deg);opacity:0}}.fall{transform-box:fill-box;transform-origin:center}',
        defs: gradient('gold', [[0, '#fff6bf'], [0.45, '#ffc52e'], [1, '#a85a00']]) + gradient('rim', [[0, '#fff3ae'], [0.3, '#e59a12'], [0.5, '#fff0a0'], [0.8, '#b86b00'], [1, '#ffd95e']], 'x1="0" y1="0" x2="1" y2="1"')
            + gradient('red', [[0, '#f5273a'], [1, '#8f0018']]) + '<radialGradient id="lamp"><stop offset="0" stop-color="#ffe27a"/><stop offset=".45" stop-color="#ff4b2b"/><stop offset="1" stop-color="#b80016"/></radialGradient>'
            + gradient('dao', [[0, '#ffd3e2'], [1, '#f2468a']]) + gradient('mai', [[0, '#fff27a'], [1, '#ffb300']]),
        body: ring(90, 19, '#5c000f') + ring(90, 16, 'url(#red)') + ring(98.6, 2.6, 'url(#rim)') + ring(81.6, 3.2, 'url(#rim)')
            // Hồi văn vuông trên nền đỏ
            + `<g fill="none" stroke="#ffcf4d" stroke-width="1.5" class="fine">${times(28, (i, deg) => `<path d="M${p(deg - 5, 85.6)}L${p(deg - 5, 94.6)}L${p(deg + 4, 94.6)}L${p(deg + 4, 88)}L${p(deg - 1, 88)}L${p(deg - 1, 91.6)}"/>`)}</g>`
            + `<g class="spin" style="--t:5s">${ring(98.6, 2.6, '#fff', 'stroke-dasharray="16 603.5" opacity=".8"')}</g>`
            + lantern(118, 0) + lantern(242, -1.5)
            // Cành hoa vắt qua đỉnh khung, lệch trái cho tự nhiên
            + `<path d="M${p(-78, 92)}C${p(-60, 112)} ${p(-34, 98)} ${p(-12, 106)}S${p(22, 98)} ${p(44, 108)}" fill="none" stroke="#4a2210" stroke-width="5" stroke-linecap="round"/><path d="M${p(-46, 103)}L${p(-52, 118)}M${p(14, 102)}L${p(22, 118)}M${p(-20, 104)}L${p(-27, 90)}" stroke="#4a2210" stroke-width="3" stroke-linecap="round"/>`
            + leaf(-64, 101, 17, -95) + leaf(-30, 103, 16, -10) + leaf(2, 104, 16, 34) + leaf(36, 104, 17, 70) + leaf(46, 106, 15, 20)
            + flower(-72, 96, 11, 'dao', 12) + flower(28, 104, 11.5, 'dao', 30) + flower(-24, 104, 12, 'mai', 8) + flower(-49, 104, 15.5, 'dao', -14) + flower(3, 103, 16, 'mai', 20) + flower(45, 103, 11, 'mai', 40)
            + `<circle cx="${at(-53, 118)[0]}" cy="${at(-53, 118)[1]}" r="3.6" fill="#f2468a"/><circle cx="${at(23, 118)[0]}" cy="${at(23, 118)[1]}" r="3.4" fill="#ffb300"/>`
            // Đồng tiền may mắn ở đáy
            + `<g transform="translate(${at(180, 95).join(' ')})"><circle r="15" fill="url(#gold)" stroke="#7a3d00" stroke-width="1.4"/><circle r="11.6" fill="none" stroke="#a85a00" stroke-width="1"/><path d="M-4.4 -4.4H4.4V4.4H-4.4Z" fill="#8f0018" stroke="#7a3d00" stroke-width="1"/><path class="fine" d="M0 -10V-6.6M0 10V6.6M-10 0H-6.6M10 0H6.6" stroke="#8a4a00" stroke-width="2"/></g>`
            + `<g class="fine">${[[-60, 112, '#ff7eae', 0], [-86, 104, '#ffd23f', -1.6], [62, 108, '#ff9cc0', -3.1], [78, 102, '#ffd23f', -4.2]].map(([deg, r, color, delay]) => {
                const [x, y] = at(deg, r)
                return `<path class="fall" style="--d:${delay}s" d="M${x} ${y}c-4 -3 -3 -8 0 -9c3 1 4 6 0 9Z" fill="${color}"/>`
            }).join('')}</g>`,
    })
}
