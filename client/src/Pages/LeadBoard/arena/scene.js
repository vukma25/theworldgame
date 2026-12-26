import { HEAD, paintDragonHead, paintFigure } from './paint.js'
import { SHADERS } from './shaders.js'
import { layoutOf } from './layout.js'

/** Màu của từng hạng: viền sáng trên giáp và hào quang sau lưng. */
const RIMS = ['#b8ffd9', '#bcd0ff', '#bcd0ff', '#a9c0ff', '#a9c0ff']
const TINTS = [[0.05, 0.9, 0.45], [0.1, 0.36, 1], [0.1, 0.36, 1], [0.06, 0.26, 0.9], [0.06, 0.26, 0.9]]

// Mốc thời gian của màn mở đầu, tính bằng giây
const IGNITE_AT = 1.1
const FIGURE_AT = [2.9, 2.3, 2.3, 1.7, 1.7]
const FIGURE_SEC = 0.9
const CRUISE = 0.42 // tốc độ bay lúc bình thường
const STILL_TIME = 14.3 // khung hình dùng khi người xem tắt hiệu ứng chuyển động
const MAX_SCALE = 1.5
const MIN_SCALE = 0.6
const SLOW_MS = 21 // khoảng cách giữa hai khung lâu hơn mức này thì kiểm tra lại
const BUDGET_MS = 13 // vẽ một khung lâu hơn mức này thì giảm độ phân giải
const HOPELESS_MS = 40 // đã giảm hết mà vẫn lâu hơn mức này thì chỉ để hình tĩnh

const clamp = (value) => Math.min(Math.max(value, 0), 1)
const easeOut = (x) => 1 - (1 - clamp(x)) ** 3
/** Lúc đầu rồng lao vào nhanh rồi chậm dần. */
const headAt = (time) => -3.1 + CRUISE * time + 3.4 * easeOut(time / 3.6)

const compile = (gl, [vertex, fragment]) => {
    const program = gl.createProgram()
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
        const shader = gl.createShader(type)
        gl.shaderSource(shader, source)
        gl.compileShader(shader)
        gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    return program
}
const finishProgram = (gl, program) => {
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const logs = gl.getAttachedShaders(program).map((shader) => gl.getShaderInfoLog(shader))
        throw new Error(`Shader lỗi: ${gl.getProgramInfoLog(program)} ${logs.join(' ')}`)
    }
    const uniforms = {}
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i += 1) {
        const { name } = gl.getActiveUniform(program, i)
        uniforms[name.replace('[0]', '')] = gl.getUniformLocation(program, name)
    }
    return { program, uniforms }
}

const imageOf = (gl, canvas) => {
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return texture
}

/**
 * Sân khấu vẽ lên `canvas`. Ném lỗi nếu máy không có WebGL2.
 * onShown: nhận số tướng đã bước ra, mỗi khi số này đổi (hạng 5 và 4 ra trước, hạng 1 ra cuối).
 * onLost: gọi khi trình duyệt thu hồi WebGL, trang chuyển sang nền tĩnh.
 */
export const createArena = (canvas, { isStill: isStatic = false, onShown, onLost } = {}) => {
    let isStill = isStatic
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' })
    if (!gl) throw new Error('Trình duyệt không hỗ trợ WebGL2')
    const started = Object.entries(SHADERS).map(([name, sources]) => [name, compile(gl, sources)])
    const programs = Object.fromEntries(started.map(([name, program]) => [name, finishProgram(gl, program)]))
    const figureImages = RIMS.map((rim, index) => imageOf(gl, paintFigure(index, rim)))
    const headImage = imageOf(gl, paintDragonHead())
    gl.bindVertexArray(gl.createVertexArray())

    const isHdr = Boolean(gl.getExtension('EXT_color_buffer_float'))
    const format = isHdr ? gl.RGBA16F : gl.RGBA8
    const samples = Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES)?.[0] ?? 0)

    let targets = null
    let size = { width: 0, height: 0 }
    let layout = null
    let scale = Math.min(window.devicePixelRatio || 1, MAX_SCALE)
    let count = 0
    let shownAt = 0 // các tướng bắt đầu xuất hiện từ giây nào

    const textureTarget = (width, height) => {
        const texture = gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height)
        for (const [key, value] of [['MIN_FILTER', gl.LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${key}`], value)
        const buffer = gl.createFramebuffer()
        gl.bindFramebuffer(gl.FRAMEBUFFER, buffer)
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
        return { texture, buffer, width, height }
    }
    const dropTargets = () => {
        if (!targets) return
        const { scene, color, depth, buffer, ...blurs } = targets
        for (const item of [scene, ...Object.values(blurs)]) {
            gl.deleteTexture(item.texture)
            gl.deleteFramebuffer(item.buffer)
        }
        gl.deleteRenderbuffer(color)
        gl.deleteRenderbuffer(depth)
        gl.deleteFramebuffer(buffer)
    }
    const buildTargets = () => {
        dropTargets()
        const [width, height] = [Math.max(Math.round(size.width * scale), 1), Math.max(Math.round(size.height * scale), 1)]
        canvas.width = width
        canvas.height = height
        const [color, depth, buffer] = [gl.createRenderbuffer(), gl.createRenderbuffer(), gl.createFramebuffer()]
        gl.bindFramebuffer(gl.FRAMEBUFFER, buffer)
        for (const [item, kind, slot] of [[color, format, gl.COLOR_ATTACHMENT0], [depth, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) {
            gl.bindRenderbuffer(gl.RENDERBUFFER, item)
            gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, kind, width, height)
            gl.framebufferRenderbuffer(gl.FRAMEBUFFER, slot, gl.RENDERBUFFER, item)
        }
        const small = (part) => textureTarget(Math.ceil(width / part), Math.ceil(height / part))
        targets = { color, depth, buffer, scene: textureTarget(width, height), nearA: small(4), nearB: small(4), farA: small(12), farB: small(12) }
    }

    const draw = (time) => {
        const figures = new Float32Array(20)
        layout.figures.forEach(({ x, top, height }, index) => {
            const show = index < count ? clamp((time - shownAt - FIGURE_AT[index]) / FIGURE_SEC) : 0
            figures.set([x, top, height, show], index * 4)
        })
        const { cup } = layout
        const since = time - IGNITE_AT
        const burst = since < 0 ? 0 : Math.exp(-since * 1.5) * clamp(since * 12)
        const use = (name) => {
            const { program, uniforms } = programs[name]
            gl.useProgram(program)
            gl.uniform2f(uniforms.uSize, size.width, size.height)
            gl.uniform1f(uniforms.uTime, time)
            gl.uniform4f(uniforms.uStage, cup.x, cup.y, cup.unit, layout.isNarrow ? 1 : 0)
            gl.uniform1f(uniforms.uHead, headAt(time))
            gl.uniform1f(uniforms.uBurst, burst)
            gl.uniform1f(uniforms.uIgnite, clamp(since * 1.4))
            gl.uniform4fv(uniforms.uFigures, figures)
            gl.uniform3fv(uniforms.uTints, TINTS.flat())
            return uniforms
        }
        const strip = (vertices, instances = 1) => gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, vertices, instances)
        const ribbon = (name, segments, instances) => {
            gl.uniform1f(use(name).uSegments, segments)
            strip((segments + 1) * 2, instances)
        }

        gl.bindFramebuffer(gl.FRAMEBUFFER, targets.buffer)
        gl.viewport(0, 0, canvas.width, canvas.height)
        gl.depthMask(true)
        gl.clear(gl.DEPTH_BUFFER_BIT)
        gl.disable(gl.DEPTH_TEST)
        gl.disable(gl.BLEND)
        use('backdrop')
        strip(4)
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
        if (count) ribbon('silk', 90, 14 * 6)
        gl.activeTexture(gl.TEXTURE0)
        for (const index of [4, 3, 2, 1, 0]) {
            if (!figures[index * 4 + 3]) continue
            const uniforms = use('figure')
            gl.uniform1i(uniforms.uIndex, index)
            gl.bindTexture(gl.TEXTURE_2D, figureImages[index])
            strip(4)
        }
        use('mist')
        strip(4)

        gl.enable(gl.DEPTH_TEST)
        gl.disable(gl.BLEND)
        use('cup')
        strip(128, 68)
        ribbon('body', 260, 16)
        gl.enable(gl.BLEND)
        gl.depthMask(false)
        ribbon('strands', 70, layout.isNarrow ? 70 : 100)
        const uniforms = use('head')
        gl.uniform4f(uniforms.uNeck, HEAD.neckX / HEAD.width, HEAD.neckY / HEAD.height, 2.1, 2.1 * (HEAD.height / HEAD.width))
        gl.bindTexture(gl.TEXTURE_2D, headImage)
        strip(4)
        const spark = use('sparks')
        gl.uniform1f(spark.uScale, canvas.width / size.width)
        gl.uniform1f(spark.uSpeed, CRUISE)
        gl.drawArrays(gl.POINTS, 0, layout.isNarrow ? 420 : 900)
        gl.disable(gl.DEPTH_TEST)
        gl.disable(gl.BLEND)

        // Gộp khử răng cưa, làm nhòe phần sáng rồi cộng lại
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, targets.buffer)
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, targets.scene.buffer)
        gl.blitFramebuffer(0, 0, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height, gl.COLOR_BUFFER_BIT, gl.NEAREST)
        const pass = (from, to, x, y, cut) => {
            const blurred = use('blur')
            gl.bindFramebuffer(gl.FRAMEBUFFER, to.buffer)
            gl.viewport(0, 0, to.width, to.height)
            gl.bindTexture(gl.TEXTURE_2D, from.texture)
            gl.uniform2f(blurred.uStep, x / to.width, y / to.height)
            gl.uniform1f(blurred.uCut, cut)
            strip(4)
        }
        pass(targets.scene, targets.nearA, 0.8, 0, 0.62)
        pass(targets.nearA, targets.nearB, 0, 0.8, -1)
        pass(targets.nearB, targets.farA, 1, 0, -1)
        pass(targets.farA, targets.farB, 0, 1, -1)
        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        gl.viewport(0, 0, canvas.width, canvas.height)
        const last = use('finish')
        for (const [slot, name, item] of [[0, 'uImage', targets.scene], [1, 'uNear', targets.nearB], [2, 'uFar', targets.farB]]) {
            gl.activeTexture(gl.TEXTURE0 + slot)
            gl.bindTexture(gl.TEXTURE_2D, item.texture)
            gl.uniform1i(last[name], slot)
        }
        strip(4)
        gl.activeTexture(gl.TEXTURE0)
    }

    // --- Vòng lặp ---
    let clock = 0
    let shown = 0
    const report = () => {
        const next = isStill ? FIGURE_AT.length : FIGURE_AT.filter((at) => clock >= shownAt + at).length
        if (next === shown) return
        shown = next
        onShown?.(next)
    }
    let previous = null
    let frame = null
    let slow = { total: 0, frames: 0 }

    /** Thời gian vẽ thật của một khung: đọc lại một điểm ảnh buộc GPU phải làm xong. */
    const measure = () => {
        const pixel = new Uint8Array(4)
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
        const from = performance.now()
        draw(clock)
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
        return performance.now() - from
    }
    /**
     * Máy vẽ không kịp thì giảm độ phân giải thay vì để giật. Nhịp khung chậm chưa chắc do phần vẽ
     * (chế độ tiết kiệm pin giới hạn 30 hình/giây), nên phải đo lại rồi mới giảm.
     */
    const adapt = (ms) => {
        // Khung đầu tiên sau khi tab bị ẩn thì không tính
        if (ms > 250) return
        slow.total += ms
        slow.frames += 1
        if (slow.frames < 45) return
        const average = slow.total / slow.frames
        slow = { total: 0, frames: 0 }
        if (average < SLOW_MS) return
        const cost = measure()
        if (cost < BUDGET_MS) return
        if (scale > MIN_SCALE) {
            scale = Math.max(scale * 0.8, MIN_SCALE)
            buildTargets()
        } else if (cost > HOPELESS_MS) {
            isStill = true
            shownAt = 0
            stop()
            drawStill()
            report()
        }
    }
    const tick = (now) => {
        frame = requestAnimationFrame(tick)
        const ms = previous === null ? 16 : now - previous
        previous = now
        clock += Math.min(ms, 100) / 1000
        adapt(ms)
        if (!isStill) draw(clock)
        report()
    }
    const drawStill = () => {
        if (layout && !gl.isContextLost()) draw(STILL_TIME)
    }
    const start = () => {
        if (isStill || frame !== null || !layout) return
        previous = null
        frame = requestAnimationFrame(tick)
    }
    const stop = () => {
        cancelAnimationFrame(frame)
        frame = null
    }
    const handleLost = () => {
        stop()
        onLost?.()
    }
    canvas.addEventListener('webglcontextlost', handleLost)

    return {
        resize(width, height) {
            size = { width, height }
            layout = layoutOf(width, height)
            buildTargets()
            if (isStill) drawStill()
            // Đổi kích thước canvas làm nó trống một khung hình, nên vẽ lại ngay
            else draw(clock)
        },
        /** Cho `total` tướng xuất hiện. Lần sau (đổi bảng) thì bỏ qua đoạn rồng bay vào.
         * isInstant: hiện ngay, dùng khi người xem đang tạm dừng. */
        reveal(total, isInstant = false) {
            count = total
            shownAt = clock > 1 ? clock - Math.min(...FIGURE_AT) : 0
            if (isStill) {
                shownAt = 0
                drawStill()
            } else if (isInstant && layout) {
                shownAt = clock - Math.max(...FIGURE_AT) - FIGURE_SEC
                draw(clock)
            }
            report()
        },
        /** Diễn lại từ đầu. */
        replay() {
            if (isStill) return
            clock = 0
            shownAt = 0
            report()
        },
        start,
        stop,
        /** Vẽ đúng một thời điểm, dùng khi kiểm tra hình ảnh. */
        drawAt(time) {
            stop()
            draw(time)
        },
        measure,
        destroy() {
            stop()
            canvas.removeEventListener('webglcontextlost', handleLost)
            gl.getExtension('WEBGL_lose_context')?.loseContext()
        }
    }
}
