const FIRST_PLATE = 108 // chiều cao bảng tên hạng 1, để không bị mép dưới cắt mất

/**
 * Vị trí của mọi thứ trên sân khấu, tính bằng px. Cả phần vẽ WebGL lẫn các bảng tên HTML đều lấy từ đây nên luôn khớp nhau.
 * figures: { x: giữa, top, height }, plates: { x, y: mép trên của bảng tên }, theo thứ hạng.
 */
export const layoutOf = (width, height) => {
    const isNarrow = width < 760
    const at = (x, top, tall) => ({ x: x * width, top: top * height, height: tall * height })
    if (isNarrow) {
        return {
            isNarrow,
            cup: { x: width / 2, y: height * 0.66, unit: Math.min(height * 0.098, width * 0.19) },
            figures: [at(0.5, 0.03, 0.56), at(0.17, 0.09, 0.4), at(0.83, 0.09, 0.4), at(0.15, 0.43, 0.36), at(0.85, 0.43, 0.36)],
            plates: [[0.5, Math.min(0.85, 1 - FIRST_PLATE / height)], [0.17, 0.355], [0.83, 0.355], [0.17, 0.665], [0.83, 0.665]].map(([x, y]) => ({ x: x * width, y: y * height }))
        }
    }
    // Màn hình rất rộng thì không dàn hết ra hai mép
    const spread = Math.min(1, (height * 1.95) / width)
    const x = (offset) => 0.5 + offset * spread
    return {
        isNarrow,
        cup: { x: width / 2, y: height * 0.655, unit: Math.min(height * 0.122, width * 0.09) },
        figures: [at(0.5, 0.02, 0.76), at(x(-0.225), 0.07, 0.66), at(x(0.225), 0.07, 0.66), at(x(-0.395), 0.1, 0.56), at(x(0.395), 0.1, 0.56)],
        plates: [[0.5, Math.min(0.855, 1 - FIRST_PLATE / height)], [x(-0.245), 0.7], [x(0.245), 0.7], [x(-0.4), 0.61], [x(0.4), 0.61]].map(([px, y]) => ({ x: px * width, y: y * height }))
    }
}
