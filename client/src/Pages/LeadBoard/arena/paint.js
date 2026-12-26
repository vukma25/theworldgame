// Vẽ sẵn các chiến tướng và đầu rồng ra canvas để làm texture. Mỗi hình ghép từ nhiều mảnh giáp chồng lên nhau,
// mảnh nào cũng tối ở giữa và sáng ở mép trên, như vật đứng ngược sáng.

export const FIGURE = { width: 640, height: 1120 }
export const HEAD = { width: 720, height: 560, neckX: 190, neckY: 330 }

const canvasOf = ({ width, height }) => Object.assign(document.createElement('canvas'), { width, height })

/** Một mảnh: tô chuyển màu rồi viền sáng phía trong, dày ở mép trên và mỏng dần xuống dưới. */
const piece = (ctx, d, { top, bottom, rim, glow = 1, y0 = 0, y1 = 1100, width = 7, shift = 3 }) => {
    const path = new Path2D(d)
    const fill = ctx.createLinearGradient(0, y0, 0, y1)
    fill.addColorStop(0, top)
    fill.addColorStop(1, bottom)
    ctx.fillStyle = fill
    ctx.fill(path)
    ctx.save()
    ctx.clip(path)
    ctx.translate(0, shift)
    ctx.strokeStyle = rim
    ctx.lineJoin = 'round'
    ctx.globalAlpha = 0.13 * glow
    ctx.lineWidth = width * 5
    ctx.stroke(path)
    ctx.globalAlpha = 0.2 * glow
    ctx.lineWidth = width * 2.4
    ctx.stroke(path)
    ctx.globalAlpha = 0.85 * glow
    ctx.lineWidth = width * 0.7
    ctx.stroke(path)
    ctx.restore()
}

const limb = (x1, y1, x2, y2, w1, w2) => {
    const length = Math.hypot(x2 - x1, y2 - y1)
    const [nx, ny] = [-(y2 - y1) / length, (x2 - x1) / length]
    const [mx, my] = [x1 + (x2 - x1) * 0.35, y1 + (y2 - y1) * 0.35]
    const bulge = Math.max(w1, w2) * 1.12
    return `M${x1 + nx * w1} ${y1 + ny * w1}Q${mx + nx * bulge} ${my + ny * bulge} ${x2 + nx * w2} ${y2 + ny * w2}`
        + `L${x2 - nx * w2} ${y2 - ny * w2}Q${mx - nx * bulge} ${my - ny * bulge} ${x1 - nx * w1} ${y1 - ny * w1}Z`
}

/** Vẽ một món dọc theo trục từ (x1, y1) tới (x2, y2); trong `draw` trục đó là chiều x dương. */
const along = (ctx, x1, y1, x2, y2, draw) => {
    ctx.save()
    ctx.translate(x1, y1)
    ctx.rotate(Math.atan2(y2 - y1, x2 - x1))
    draw(Math.hypot(x2 - x1, y2 - y1))
    ctx.restore()
}

const HELMETS = {
    crown: (p) => {
        p('M-30 120L-46 34L-26 74L-15 14L0 -34L15 14L26 74L46 34L30 120Z', 1)
        p('M-34 112L0 98L34 112L31 168L14 204L0 212L-14 204L-31 168Z', 0.8)
        p('M-34 112L0 128L34 112L30 146L0 156L-30 146Z', 1)
    },
    horned: (p) => {
        p('M-30 128C-74 110-96 66-88 8C-72 52-52 78-18 96Z', 1)
        p('M30 128C74 110 96 66 88 8C72 52 52 78 18 96Z', 1)
        p('M-34 128C-34 90-16 76 0 70C16 76 34 90 34 128L28 178L0 212L-28 178Z', 0.8)
        p('M-8 74L0 46L8 74L5 150L0 160L-5 150Z', 1)
    },
    hat: (p) => {
        p('M-24 116L24 116L26 176L0 210L-26 176Z', 0.6)
        p('M-128 142C-84 118-52 108-40 100C-30 58-6 20 52 -12C40 24 36 66 42 100C54 108 92 114 134 134C76 146-70 152-128 142Z', 1)
        p('M-42 100C-20 112 22 112 43 100L45 114C20 126-22 126-45 114Z', 0.7)
    },
    plume: (p) => {
        p('M-4 92C-30 40-92 22-150 46C-112 50-98 62-88 78C-116 78-134 92-146 116C-108 100-66 112-26 134Z', 0.9)
        p('M-32 130C-32 92-14 76 4 74C24 78 34 96 34 130L24 180L0 210L-24 180Z', 0.8)
        p('M-34 124L6 132L38 116L30 148L4 160L-28 148Z', 1)
    },
    hood: (p) => {
        p('M0 58C-44 74-58 120-52 176C-46 204-30 222 0 230C30 222 46 204 52 176C58 120 44 74 0 58Z', 0.9)
        p('M0 96C-24 104-32 132-28 168L0 204L28 168C32 132 24 104 0 96Z', 0.25)
    }
}

const WEAPONS = {
    /** Đại kiếm chống thẳng xuống trước mặt. */
    greatsword: (p) => {
        p('M-9 404L9 404L9 480L-9 480Z', 0.7)
        p('M0 384L15 402L0 420L-15 402Z', 1)
        p('M-86 474C-54 492-30 486 0 482C30 486 54 492 86 474C74 514 36 512 18 516L-18 516C-36 512-74 514-86 474Z', 1)
        p('M-19 514L19 514L16 960L0 1024L-16 960Z', 0.8)
        p('M-4 520L4 520L3 930L0 960L-3 930Z', 1)
    },
    spear: (p, ctx) => along(ctx, 250, 960, -116, -6, (n) => {
        p(`M0 -5L${n - 130} -5L${n - 130} 5L0 5Z`, 0.9)
        p(`M${n - 150} 0C${n - 128} -42 ${n - 96} -46 ${n - 74} -34C${n - 96} -20 ${n - 92} -12 ${n - 60} -13L${n + 26} 0L${n - 60} 13C${n - 92} 12 ${n - 96} 20 ${n - 74} 34C${n - 96} 46 ${n - 128} 42 ${n - 150} 0Z`, 1)
    }),
    staff: (p, ctx) => along(ctx, -196, 980, -170, 40, (n) => {
        p(`M0 -6L${n - 60} -5L${n - 60} 5L0 6Z`, 0.9)
        p(`M${n - 74} 0C${n - 50} -58 ${n + 26} -62 ${n + 62} -14C${n + 28} -34 ${n - 4} -32 ${n - 12} -4C${n - 6} 22 ${n + 20} 28 ${n + 40} 16C${n + 10} 58 ${n - 50} 48 ${n - 74} 0Z`, 1)
    }),
    /** Đao lưỡi rộng cầm chéo. */
    glaive: (p, ctx) => along(ctx, -150, 1010, 176, 40, (n) => {
        p(`M0 -6L${n - 190} -6L${n - 190} 6L0 6Z`, 0.9)
        p(`M${n - 214} -16L${n - 170} -12C${n - 110} -20 ${n - 40} -46 ${n + 40} -20C${n + 4} 4 ${n - 20} 34 ${n - 70} 44C${n - 60} 26 ${n - 84} 24 ${n - 104} 40C${n - 106} 20 ${n - 150} 16 ${n - 214} 16Z`, 1)
    }),
    blades: (p, ctx) => {
        for (const side of [-1, 1]) {
            along(ctx, side * 150, 560, side * 262, 960, (n) => {
                p('M-46 -8L10 -8L10 8L-46 8Z', 0.7)
                p('M8 -30L22 -26L22 26L8 30Z', 1)
                p(`M20 -14C${n * 0.4} -34 ${n * 0.75} -26 ${n} ${side * -34}C${n * 0.85} 10 ${n * 0.5} 20 20 14Z`, 1)
            })
        }
    }
}

/** Tư thế: khuỷu và bàn tay của tay trái, tay phải (nhìn từ phía người xem). */
const FIGURES = [
    { helmet: 'crown', weapon: 'greatsword', left: [-146, 402, -14, 452], right: [146, 402, 14, 452], cape: 1.15, isWeaponFront: true, spikes: 3 },
    { helmet: 'plume', weapon: 'spear', left: [-158, 404, -20, 420], right: [168, 420, 96, 540], cape: 0.8, isWeaponFront: true, spikes: 1 },
    { helmet: 'horned', weapon: 'glaive', left: [-160, 420, -30, 610], right: [156, 400, 74, 342], cape: 0.9, isWeaponFront: true, spikes: 2 },
    { helmet: 'hat', weapon: 'staff', left: [-150, 400, -182, 480], right: [156, 420, 212, 520], cape: 1.05, isWeaponFront: true, spikes: 0 },
    { helmet: 'hood', weapon: 'blades', left: [-160, 420, -152, 560], right: [160, 420, 152, 560], cape: 0.9, isWeaponFront: false, spikes: 2 }
]

export const paintFigure = (index, rim) => {
    const canvas = canvasOf(FIGURE)
    const ctx = canvas.getContext('2d')
    // Sáng từ phía trên sau lưng, xuống tới chân thì gần như tắt
    const rimLight = ctx.createLinearGradient(0, 40, 0, 1060)
    rimLight.addColorStop(0, rim)
    rimLight.addColorStop(0.35, rim)
    rimLight.addColorStop(1, `${rim}22`)
    const { helmet, weapon, left, right, cape, isWeaponFront, spikes } = FIGURES[index]
    ctx.translate(FIGURE.width / 2, 44)
    ctx.scale(0.95, 0.95)
    /** light: 0 (chìm trong bóng) tới 1 (đón sáng nhiều nhất). */
    const p = (d, light = 0.7, options = {}) => {
        const mix = (value) => Math.round(value * (0.35 + light * 0.65))
        piece(ctx, d, { top: `rgb(${mix(50)},${mix(60)},${mix(82)})`, bottom: `rgb(${mix(7)},${mix(9)},${mix(16)})`, rim: rimLight, glow: 0.12 + light * light * 0.88, width: 3 + light * 4, ...options })
    }
    const mirror = (draw) => {
        for (const side of [1, -1]) {
            ctx.save()
            ctx.scale(side, 1)
            draw(side)
            ctx.restore()
        }
    }

    // Áo choàng: nhiều dải dài rách ở đuôi
    ctx.save()
    ctx.scale(cape, 1)
    mirror(() => {
        p('M10 262C96 258 128 300 150 420C186 600 246 760 262 960C236 930 224 920 214 900C214 960 206 1000 190 1050C172 1000 160 980 150 950C140 1000 126 1030 104 1070C96 960 40 700 0 560Z', 0.3)
        p('M96 288C128 420 150 640 196 880C164 800 130 700 104 560Z', 0.45, { width: 3 })
        p('M40 300C70 520 92 760 128 990C90 880 60 720 34 520Z', 0.25, { width: 3 })
    })
    ctx.restore()

    if (!isWeaponFront) WEAPONS[weapon](p, ctx)

    // Chân giáp
    mirror((side) => {
        const x = side > 0 ? 6 : 0
        p(limb(40, 540, 58 + x, 760, 36, 25), 0.45)
        p(limb(58 + x, 748, 62 + x, 970, 27, 15), 0.6)
        p(`M${32 + x} 742L${60 + x} 704L${88 + x} 742L${78 + x} 800L${60 + x} 824L${42 + x} 800Z`, 1)
        p(`M${46 + x} 950L${80 + x} 950C${92 + x} 990 ${104 + x} 1012 ${100 + x} 1034L${38 + x} 1034C${38 + x} 1000 ${44 + x} 980 ${46 + x} 950Z`, 0.7)
    })

    // Tà giáp
    mirror(() => {
        p('M34 492C84 500 112 560 134 700C142 760 146 800 140 846C112 800 78 720 58 640Z', 0.6)
        p('M20 490C62 510 82 570 92 660C96 710 92 744 84 776C60 730 36 660 22 590Z', 0.85)
    })
    p('M-26 486L26 486L34 640C28 740 14 800 0 846C-14 800-28 740-34 640Z', 0.75)
    p('M-9 500L9 500L12 640L0 770L-12 640Z', 0.35, { width: 3 })

    // Thân
    p('M-76 268C-40 252 40 252 76 268L92 340C80 400 64 440 58 500L0 520L-58 500C-64 440-80 400-92 340Z', 0.45)
    mirror(() => {
        p('M3 292C40 282 72 290 84 318C84 362 58 392 4 404Z', 0.9)
        p('M4 412L62 396L56 432L4 448Z', 0.6, { width: 4 })
        p('M4 454L54 438L54 470L4 484Z', 0.6, { width: 4 })
    })
    p('M-64 478L0 496L64 478L68 512L0 536L-68 512Z', 0.9)
    p('M0 482L20 508L0 536L-20 508Z', 1)

    const arm = ([ex, ey, hx, hy], side) => {
        p(limb(side * 104, 304, ex, ey, 29, 22), 0.4)
        p(limb(ex, ey, hx, hy, 27, 16), 0.75)
        p(`M${hx - 17} ${hy}L${hx} ${hy - 19}L${hx + 17} ${hy}L${hx} ${hy + 19}Z`, 0.7)
        p(`M${ex - 27} ${ey - 2}L${ex + side * 12} ${ey - 36}L${ex + 27} ${ey + 2}L${ex} ${ey + 28}Z`, 1)
    }
    if (isWeaponFront && weapon !== 'greatsword') WEAPONS[weapon](p, ctx)
    arm(left, -1)
    arm(right, 1)
    if (weapon === 'greatsword') WEAPONS[weapon](p, ctx)

    // Giáp vai chồng lớp, càng cao càng nhọn
    mirror(() => {
        p('M70 330C100 336 146 356 158 396C164 350 156 312 136 292Z', 0.5)
        p('M62 300C104 296 158 316 178 362C182 312 168 276 132 260Z', 0.75)
        p('M48 274C92 252 150 262 196 316C190 262 160 232 112 228C82 228 58 246 48 274Z', 1)
        for (let i = 0; i < spikes; i += 1) p(`M${104 + i * 26} ${240 + i * 13}L${134 + i * 38} ${166 + i * 32}L${134 + i * 24} ${252 + i * 16}Z`, 1)
    })
    p('M-40 262L0 230L40 262L22 300L0 314L-22 300Z', 0.7)
    ctx.save()
    ctx.translate(0, 62)
    ctx.scale(0.94, 0.94)
    HELMETS[helmet](p)
    // Mắt sáng trong mũ
    ctx.fillStyle = rim
    ctx.shadowColor = rim
    ctx.shadowBlur = 18
    for (const side of [-1, 1]) ctx.fill(new Path2D(`M${side * 5} 150L${side * 21} 142L${side * 17} 151Z`))
    ctx.restore()
    // Phủ bóng: đầu và vai hắt sáng, thân dưới chìm dần
    ctx.globalCompositeOperation = 'source-atop'
    const shade = ctx.createLinearGradient(0, 380, 0, 1060)
    shade.addColorStop(0, 'rgba(2,4,10,0)')
    shade.addColorStop(1, 'rgba(2,4,10,0.7)')
    ctx.fillStyle = shade
    ctx.fillRect(-400, -60, 800, 1300)
    const sheen = ctx.createRadialGradient(0, 120, 20, 0, 200, 330)
    sheen.addColorStop(0, `${rim}30`)
    sheen.addColorStop(1, `${rim}00`)
    ctx.fillStyle = sheen
    ctx.fillRect(-400, -60, 800, 1300)
    return canvas
}

export const paintDragonHead = () => {
    const canvas = canvasOf(HEAD)
    const ctx = canvas.getContext('2d')
    const rim = '#fff1b8'
    const p = (d, light = 0.7, options = {}) => piece(ctx, d, {
        top: `hsl(${22 + light * 18},100%,${14 + light * 34}%)`, bottom: `hsl(${2 + light * 14},95%,${5 + light * 14}%)`, rim, glow: 0.35 + light * 0.65, y0: 120, y1: 420, width: 3 + light * 4, ...options
    })
    // Bờm lửa phía sau
    const flames = [[-10, 330, 0.3], [8, 240, 0.35], [30, 160, 0.45], [70, 92, 0.5], [0, 420, 0.3], [40, 470, 0.35]]
    for (const [x, y, light] of flames) p(`M330 ${250 + (y - 250) * 0.3}C260 ${y + 40} 150 ${y + 34} ${x} ${y}C110 ${y - 8} 210 ${y - 40} 350 ${210 + (y - 250) * 0.25}Z`, light)
    // Sừng nai
    p('M372 184C330 130 250 92 150 78C210 74 236 70 262 58C200 56 168 40 146 14C220 44 290 40 330 74C332 50 322 30 300 6C360 34 392 100 416 172Z', 0.95)
    // Hàm dưới, râu cằm
    p('M330 372C390 402 452 420 520 418C566 416 592 400 604 384C560 384 520 372 486 348L360 316Z', 0.5)
    p('M398 398C396 446 364 486 312 512C330 476 330 440 350 392Z', 0.6)
    p('M450 412C452 456 436 492 404 526C410 486 404 450 412 404Z', 0.7)
    p('M506 416C512 446 508 470 490 494C488 462 478 440 474 414Z', 0.6)
    // Khoang miệng
    ctx.fillStyle = '#3a0400'
    ctx.fill(new Path2D('M380 320L486 344C530 366 570 378 602 380L622 330L480 300Z'))
    // Lưỡi
    p('M420 344C480 340 540 356 592 340C560 372 500 372 440 366Z', 0.35, { rim: '#ff7a3c' })
    ctx.fillStyle = '#fffbe6'
    for (const [x, y, h] of [[612, 322, 46], [580, 326, 26], [552, 324, 24], [524, 320, 22], [496, 314, 20]]) ctx.fill(new Path2D(`M${x - 9} ${y}L${x + 9} ${y}L${x - 3} ${y + h}Z`))
    for (const [x, y, h] of [[586, 388, 34], [556, 386, 22], [526, 378, 20]]) ctx.fill(new Path2D(`M${x - 8} ${y}L${x + 8} ${y}L${x - 1} ${y - h}Z`))
    // Má và mang
    p('M300 208C250 250 240 330 284 384C330 396 372 380 400 344C384 300 372 250 372 206Z', 0.55)
    p('M296 300C262 312 226 312 186 300C220 342 268 356 312 344Z', 0.8)
    p('M306 344C276 366 242 372 204 370C242 402 292 402 336 376Z', 0.7)
    p('M318 246C284 246 250 232 220 206C238 256 276 290 326 292Z', 0.85)
    // Hàm trên, mõm
    p('M350 214C410 190 470 204 520 232C548 214 590 206 622 224C652 242 656 284 630 326C590 334 540 332 490 316C440 306 396 322 372 326C344 290 336 250 350 214Z', 0.85)
    p('M520 240C560 246 590 262 604 292C576 280 540 278 502 286C474 272 486 246 520 240Z', 0.6, { width: 3 })
    // Mũi cuộn
    p('M588 226C584 194 612 176 640 186C664 196 666 226 646 240C650 220 638 210 624 214C612 220 614 234 624 246Z', 1)
    // Vảy trên má và mõm
    ctx.save()
    ctx.clip(new Path2D('M300 208C250 250 240 330 284 384C330 396 372 380 400 344L420 316L520 300L500 240L372 206Z'))
    ctx.lineWidth = 2.4
    for (let row = 0; row < 15; row += 1) {
        for (let col = 0; col < 17; col += 1) {
            const [x, y] = [250 + col * 17 + (row % 2) * 8.5, 204 + row * 13]
            ctx.strokeStyle = `rgba(90,14,0,${0.75 - col * 0.03})`
            ctx.beginPath()
            ctx.arc(x, y, 9, 0.1, Math.PI - 0.1)
            ctx.stroke()
            ctx.strokeStyle = 'rgba(255,226,140,0.35)'
            ctx.beginPath()
            ctx.arc(x, y + 2.4, 9, 0.5, Math.PI - 0.5)
            ctx.stroke()
        }
    }
    ctx.restore()
    // Mày rực lửa
    p('M352 222C388 178 444 172 500 212C462 208 440 214 424 236C404 214 380 212 352 222Z', 1)
    p('M372 200C360 160 330 140 296 134C336 122 396 134 428 180Z', 0.95)
    // Tai
    p('M340 216C300 206 262 176 240 136C290 152 344 168 370 200Z', 0.7)
    // Mắt
    ctx.shadowColor = '#ffffff'
    ctx.shadowBlur = 26
    ctx.fillStyle = '#ffffff'
    ctx.fill(new Path2D('M424 246C440 226 464 224 482 240C466 256 444 260 424 246Z'))
    ctx.shadowBlur = 0
    ctx.fillStyle = '#c21807'
    ctx.fill(new Path2D('M452 228C460 236 460 248 453 256C446 248 446 236 452 228Z'))
    // Râu dài
    ctx.lineCap = 'round'
    for (const [d, color] of [['M630 250C690 250 716 200 690 150C670 116 630 130 640 158', '#ffd76a'], ['M622 268C690 300 716 350 690 410C668 456 610 450 616 414', '#ffb03a']]) {
        ctx.shadowColor = '#ff8a00'
        ctx.shadowBlur = 14
        ctx.strokeStyle = color
        ctx.lineWidth = 7
        ctx.stroke(new Path2D(d))
    }
    return canvas
}
