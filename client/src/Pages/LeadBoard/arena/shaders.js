// Mọi hình khối đều tính từ gl_VertexID nên không cần buffer nào. Đơn vị 3D là "u": cúp cao 2u, tâm cúp ở gốc tọa độ.

const HEADER = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uSize;      // kích thước khung vẽ, tính bằng px của trang
uniform float uTime;
uniform vec4 uStage;     // tâm cúp (px), số px của 1u, 1 nếu là màn hình hẹp
uniform float uHead;     // vị trí đầu rồng trên đường bay
uniform float uBurst;    // chớp sáng khi cúp bừng lên
uniform float uIgnite;   // 0 tối, 1 sân khấu đã sáng
uniform vec4 uFigures[5]; // giữa x, đỉnh y, chiều cao (px), độ hiện
uniform vec3 uTints[5];
const float PI = 3.14159265;
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float hash2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
    float sum = 0.0, amp = 0.5;
    for (int i = 0; i < 4; i++) { sum += amp * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; amp *= 0.5; }
    return sum;
}
vec4 toClip(vec2 px, float depth) { return vec4(px.x / uSize.x * 2.0 - 1.0, 1.0 - px.y / uSize.y * 2.0, depth, 1.0); }
`

const SPACE = `
const float LENGTH = 2.5; // thân rồng dài bao nhiêu trên đường bay
/** Nhìn hơi từ dưới lên, để mọi thứ trông to và cao. */
vec3 tilt(vec3 p) { float a = 0.17; return vec3(p.x, p.y * cos(a) + p.z * sin(a), p.z * cos(a) - p.y * sin(a)); }
vec2 toPx(vec3 p) { p = tilt(p); return uStage.xy + vec2(p.x, -p.y) * uStage.z * 8.0 / (8.0 - p.z); }
vec4 project(vec3 p) { return toClip(toPx(p), -tilt(p).z / 8.0); }
/** Đường bay khép kín: xoắn quanh cúp đi lên ở vòng ngoài rồi đi xuống ở vòng trong, nên thân không tự cắt nhau. */
vec3 spine(float a) {
    float rise = max(a, -PI * 0.5), before = min(a + PI * 0.5, 0.0);
    float r = 1.72 + 0.38 * cos(rise) + 0.12 * sin(5.0 * a);
    float turn = 3.0 * a;
    return vec3(r * cos(turn), 0.45 + 1.5 * sin(rise) + before * 1.1 + 0.2 * sin(7.0 * a + 1.0), r * sin(turn) * 0.9);
}
struct Frame { vec3 at, forward, side, up; };
Frame frameAt(float a) {
    Frame f;
    f.at = spine(a);
    f.forward = normalize(spine(a + 0.015) - spine(a - 0.015));
    f.side = normalize(cross(f.forward, vec3(0, 1, 0)));
    f.up = cross(f.side, f.forward);
    return f;
}
float bodyRadius(float s) { return 0.255 * smoothstep(-0.09, 0.16, s) * mix(1.0, 0.0, smoothstep(0.38, 1.0, s)) + 0.006; }
`

const FULLSCREEN = `${HEADER}
out vec2 vPx;
void main() {
    vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    vPx = p * uSize;
    gl_Position = toClip(vPx, 0.0);
}`

/** Nền: trời đêm, luồng sáng lạnh sau lưng các tướng, ánh xanh lá quanh cúp. */
const backdrop = [FULLSCREEN, `${HEADER}
in vec2 vPx;
out vec4 color;
void main() {
    vec2 uv = vPx / uSize;
    vec2 fromLight = (vPx - vec2(uSize.x * 0.5, uSize.y * -0.04)) / uSize.y;
    vec2 fromCup = (vPx - uStage.xy) / uSize.y;
    float smoke = fbm(vPx / uSize.y * 3.0 + vec2(uTime * 0.03, uTime * -0.05));
    vec3 c = mix(vec3(0.004, 0.016, 0.085), vec3(0.002, 0.012, 0.045), smoothstep(0.35, 1.0, uv.y));

    // Luồng sáng lạnh từ trên cao
    float angle = atan(fromLight.x, fromLight.y);
    float shafts = 0.45 + 0.9 * pow(noise(vec2(angle * 9.0 + uTime * 0.05, uTime * 0.1)), 2.0);
    float cold = exp(-length(fromLight * vec2(0.85, 1.0)) * 2.3);
    c += vec3(0.10, 0.34, 1.0) * cold * shafts * (0.4 + smoke) * uIgnite * 0.85;

    // Hào quang riêng của từng tướng
    for (int i = 0; i < 5; i++) {
        vec4 f = uFigures[i];
        vec2 d = (vPx - vec2(f.x, f.y + f.z * 0.36)) / f.z;
        c += uTints[i] * exp(-dot(d, d) * 11.0) * f.w * 0.26 * (0.3 + smoke);
    }

    // Lửa quanh cúp, bùng thành tia khi cúp sáng lên
    float r = length(fromCup);
    float around = atan(fromCup.y, fromCup.x);
    c += vec3(0.0, 0.52, 0.27) * exp(-r * 5.5) * (0.35 + smoke * 0.8) * uIgnite;
    float bend = around + 0.35 * sin(r * 9.0 - uTime * 2.0) + (noise(fromCup * 6.0 + 9.0) - 0.5) * 0.5;
    float rays = pow(noise(vec2(cos(bend), sin(bend)) * 9.0 + 20.0), 5.0) * 3.0 + pow(noise(vec2(cos(bend), sin(bend)) * (17.0 + r) + 60.0 - uTime * 0.6), 6.0) * 2.5;
    c += (vec3(0.05, 0.85, 0.45) * rays * exp(-r * 1.9) * 1.6 + vec3(1.0, 0.75, 0.35) * exp(-r * 6.0) * 1.8) * uBurst;

    // Sao và bụi sáng
    vec2 cell = vPx / 26.0;
    float star = step(0.985, hash2(floor(cell))) * smoothstep(0.12, 0.0, length(fract(cell) - 0.5));
    c += vec3(0.7, 0.8, 1.0) * star * (0.4 + 0.6 * sin(uTime * 2.0 + hash2(floor(cell) + 3.0) * 40.0)) * (1.0 - uv.y) * 0.7;
    color = vec4(c, 1.0);
}`]

/** Lụa đỏ bung ra từ sau lưng người hạng nhất. */
const silk = [`${HEADER}
uniform float uSegments;
out vec2 vAt;
out float vId;
void main() {
    int strip = gl_InstanceID / 14, row = gl_InstanceID % 14;
    float id = float(strip), q = float(gl_VertexID >> 1) / uSegments;
    float v = (float(row) + float(gl_VertexID & 1)) / 14.0 * 2.0 - 1.0;
    float side = strip % 2 == 0 ? 1.0 : -1.0, level = float(strip / 2);
    float t = uTime * 0.55 + id * 1.7;
    vec4 king = uFigures[0];
    float reach = min(uSize.x * 0.56, uSize.y * 0.95) * (1.0 - level * 0.11);
    float open = smoothstep(0.0, 1.0, king.w);
    vec2 p = vec2(king.x, king.y + king.z * 0.3);
    p.x += side * q * reach * open;
    p.y += uSize.y * (mix(-0.02, -0.22 + level * 0.155, pow(q, 0.75)) + 0.045 * sin(q * 5.5 - t * 1.5 + level) * q);
    float twist = 0.55 + 0.45 * sin(q * 4.2 - t + level * 2.1);
    float width = uSize.y * 0.105 * (0.35 + 1.15 * sin(PI * pow(q, 0.7))) * (0.35 + 0.65 * twist);
    p += normalize(vec2(-0.35 * side * cos(q * 5.5 - t * 1.5), 1.0)) * v * width;
    p.y += uSize.y * 0.012 * sin(v * 5.0 + q * 11.0 - t * 2.5);
    vAt = vec2(q, v);
    vId = id;
    gl_Position = toClip(p, 0.0);
}`, `${HEADER}
in vec2 vAt;
in float vId;
out vec4 color;
float fold(vec2 p) {
    float t = uTime * 0.7 + vId * 3.0;
    return sin(p.y * 4.5 + p.x * 9.0 - t * 1.7) * 0.5 + sin(p.y * 9.0 - p.x * 7.0 + t) * 0.26 + noise(vec2(p.x * 10.0 - t, p.y * 3.4 + vId * 5.0)) * 0.9;
}
void main() {
    vec2 e = vec2(0.012, 0.0);
    float slope = (fold(vAt + e.yx * 3.0) - fold(vAt - e.yx * 3.0)) / 0.072, along = (fold(vAt + e) - fold(vAt - e)) / 0.024;
    float light = clamp(0.42 + slope * 0.13 + along * 0.016, 0.0, 1.0);
    float glow = exp(-vAt.x * 1.8);
    vec3 c = mix(vec3(0.10, 0.004, 0.02), vec3(0.78, 0.07, 0.11), light);
    c += vec3(1.0, 0.62, 0.55) * pow(light, 4.0) * 0.75 + vec3(0.9, 0.5, 0.45) * glow * light * 0.55;
    float edge = smoothstep(0.86, 0.97, abs(vAt.y));
    c = mix(c, vec3(1.0, 0.66, 0.26) * (0.4 + light), edge * 0.85);
    float frayed = smoothstep(1.0, 0.62, vAt.x + noise(vec2(vAt.y * 6.0 + vId, vAt.x * 5.0 - uTime * 0.4)) * 0.32);
    float a = frayed * smoothstep(1.0, 0.93, abs(vAt.y)) * smoothstep(0.12, 0.6, uFigures[0].w) * 0.94;
    color = vec4(c * a * (0.75 - 0.2 * mod(floor(vId / 2.0), 2.0)), a);
}`]

const figure = [`${HEADER}
uniform int uIndex;
out vec2 vUv;
void main() {
    vUv = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    vec4 f = uFigures[uIndex];
    float late = 1.0 - f.w;
    float height = f.z * (1.0 + late * late * 0.22);
    vec2 p = vec2(f.x + (vUv.x - 0.5) * height * 4.0 / 7.0, f.y + vUv.y * height - late * late * f.z * 0.12);
    p.y += sin(uTime * 0.8 + float(uIndex) * 1.9) * f.z * 0.008;
    gl_Position = toClip(p, 0.0);
}`, `${HEADER}
uniform int uIndex;
uniform sampler2D uImage;
in vec2 vUv;
out vec4 color;
void main() {
    float seed = float(uIndex) * 4.7, show = uFigures[uIndex].w;
    vec2 uv = vUv;
    uv.x += (sin(uv.y * 9.0 - uTime * 1.6 + seed) * 0.008 + sin(uv.y * 21.0 - uTime * 2.3 + seed) * 0.003) * smoothstep(0.45, 1.0, uv.y) * (0.4 + 2.0 * abs(uv.x - 0.5));
    vec4 c = texture(uImage, uv);
    // Ánh sáng quét ngang giáp, và lóe lên lúc vừa hiện ra
    float sweep = exp(-pow((uv.x + uv.y * 0.5 - fract(uTime * 0.09 + seed * 0.13) * 3.2 + 0.6) * 9.0, 2.0));
    float bright = max(c.r, max(c.g, c.b));
    float flash = smoothstep(0.35, 0.75, show) * (1.0 - smoothstep(0.75, 1.0, show));
    c.rgb *= mix(0.42, 1.55, smoothstep(0.22, 0.75, bright));
    c.rgb = mix(c.rgb * 0.05, c.rgb, smoothstep(0.4, 0.9, show));
    c.rgb += c.rgb * bright * (sweep * 2.2 + flash * 6.0) + uTints[uIndex] * bright * bright * 0.35;
    // Thân dưới tan vào khói như nét mực
    float smoke = fbm(vec2(uv.x * 5.0 + seed, uv.y * 3.0 - uTime * 0.25));
    float a = smoothstep(1.02, 0.62, uv.y + smoke * 0.34) * smoothstep(0.0, 0.45, show);
    color = c * a;
}`]

/** Khói thấp và luồng sáng phủ trước các tướng, sau rồng. */
const mist = [FULLSCREEN, `${HEADER}
in vec2 vPx;
out vec4 color;
void main() {
    vec2 uv = vPx / uSize, p = vPx / uSize.y;
    vec2 d = (vPx - vec2(uSize.x * 0.5, uSize.y * -0.1)) / uSize.y;
    float shaft = pow(noise(vec2(atan(d.x, d.y) * 11.0 - uTime * 0.07, 3.0)), 3.0) * exp(-length(d) * 1.9) * 0.2 * uIgnite;
    float swirl = fbm(p * vec2(2.2, 4.0) + vec2(fbm(p * 2.0 - uTime * 0.05) * 1.6 + uTime * 0.05, uTime * 0.02));
    float a = smoothstep(0.52, 1.0, uv.y + (swirl - 0.5) * 0.36) * 0.86;
    float warm = exp(-length((vPx - uStage.xy - vec2(0, uStage.z)) / uSize.y) * 3.4) * uIgnite;
    vec3 c = mix(vec3(0.006, 0.014, 0.05), vec3(0.0, 0.30, 0.17), warm * smoothstep(0.3, 0.8, swirl) + warm * 0.12);
    color = vec4(c * a + vec3(0.2, 0.42, 1.0) * shaft, a);
}`]

const GOLD = `
/** Vàng đánh bóng: phản chiếu trời lạnh phía trên, lửa phía dưới và vài dải đèn quay chậm. */
vec3 gold(vec3 n, float turn) {
    vec3 r = reflect(vec3(0, 0, -1), n);
    float sky = smoothstep(0.05, 0.9, r.y), ground = smoothstep(0.1, -0.8, r.y);
    float lamps = pow(0.5 + 0.5 * sin(atan(r.x, r.z + 1.2) * 7.0 + turn), 6.0);
    vec3 env = vec3(0.16, 0.05, 0.01) + vec3(0.95, 0.82, 0.62) * sky + vec3(0.9, 0.24, 0.03) * ground + vec3(1.6, 1.15, 0.6) * lamps * (0.35 + sky);
    float rim = pow(1.0 - max(n.z, 0.0), 3.0);
    return env * vec3(1.0, 0.66, 0.22) + vec3(1.0, 0.5, 0.12) * rim * 0.9;
}
`

const CUP_POINTS = [
    [0, -1.34], [0.86, -1.34], [0.84, -1.1], [0.7, -1.06], [0.68, -1.0], [0.5, -0.97], [0.46, -0.9], [0.22, -0.82], [0.11, -0.66], [0.09, -0.5], [0.17, -0.43],
    [0.1, -0.35], [0.13, -0.25], [0.36, -0.12], [0.54, 0.12], [0.62, 0.45], [0.64, 0.8], [0.73, 0.89], [0.66, 0.94], [0.58, 0.88], [0.5, 0.3], [0, 0.02]
]
const cup = [`${HEADER}${SPACE}
const vec2 PROFILE[${CUP_POINTS.length}] = vec2[](${CUP_POINTS.map(([x, y]) => `vec2(${x.toFixed(3)},${y.toFixed(3)})`).join(',')});
out vec3 vNormal;
out vec3 vAt;
vec2 profile(float s) {
    float k = clamp(s, 0.0, 1.0) * float(PROFILE.length() - 1);
    int i = min(int(k), PROFILE.length() - 2);
    return mix(PROFILE[i], PROFILE[i + 1], k - float(i));
}
vec3 handle(float s, float side) {
    vec2 a = vec2(0.6, 0.62), b = vec2(1.5, 1.2), c = vec2(1.32, -0.35), d = vec2(0.26, -0.14);
    vec2 p = mix(mix(mix(a, b, s), mix(b, c, s), s), mix(mix(b, c, s), mix(c, d, s), s), s);
    return vec3(p.x * side, p.y, 0.0);
}
void main() {
    float s = float(gl_VertexID >> 1), edge = float(gl_VertexID & 1);
    vec3 p, n;
    if (gl_InstanceID < 48) {
        s /= 63.0;
        float th = (float(gl_InstanceID) + edge) / 48.0 * 2.0 * PI;
        vec2 q = profile(s), d = profile(s + 0.012) - profile(s - 0.012);
        vec2 m = normalize(vec2(d.y, -d.x) + 1e-5);
        p = vec3(q.x * sin(th), q.y, q.x * cos(th));
        n = vec3(m.x * sin(th), m.y, m.x * cos(th));
    } else {
        s /= 63.0;
        int k = gl_InstanceID - 48;
        float side = k < 10 ? 1.0 : -1.0, th = (float(k % 10) + edge) / 10.0 * 2.0 * PI;
        vec3 f = normalize(handle(s + 0.01, side) - handle(s - 0.01, side)), o = normalize(cross(f, vec3(0, 0, 1)));
        n = o * cos(th) + vec3(0, 0, 1) * sin(th);
        p = handle(s, side) + n * (0.05 + 0.035 * sin(s * PI));
    }
    vNormal = tilt(n);
    vAt = p;
    gl_Position = project(p);
}`, `${HEADER}${GOLD}
in vec3 vNormal;
in vec3 vAt;
out vec4 color;
void main() {
    vec3 n = normalize(vNormal);
    if (n.z < 0.0) n = -n;
    vec3 c = gold(n, uTime * 0.5);
    // Rãnh khắc trên thân cúp, đế đá đen viền vàng
    float th = atan(vAt.x, vAt.z);
    float flute = smoothstep(-0.2, -0.1, vAt.y) * smoothstep(0.42, 0.2, vAt.y);
    c *= 1.0 - 0.3 * flute * smoothstep(0.5, -0.2, cos(th * 14.0));
    if (vAt.y < -1.08) c = mix(vec3(0.02, 0.012, 0.016) + c * 0.05, c, smoothstep(0.035, 0.0, abs(vAt.y + 1.2)));
    c += vec3(1.0, 0.45, 0.1) * (0.10 + uBurst * 1.3) * pow(1.0 - n.z, 2.0);
    color = vec4(c * mix(0.12, 1.0, uIgnite), 1.0);
}`]

const body = [`${HEADER}${SPACE}
uniform float uSegments;
out vec3 vNormal;
out vec2 vAt; // dọc thân, vòng quanh thân
out float vFin;
void main() {
    float s = float(gl_VertexID >> 1) / uSegments, edge = float(gl_VertexID & 1);
    Frame f = frameAt(uHead - s * LENGTH);
    float r = bodyRadius(s);
    vec3 p;
    vFin = 0.0;
    if (gl_InstanceID < 14) {
        float th = (float(gl_InstanceID) + edge) / 14.0 * 2.0 * PI;
        vec3 n = f.side * cos(th) + f.up * sin(th);
        p = f.at + n * r * vec3(1.0);
        vNormal = tilt(n);
        vAt = vec2(s, th / (2.0 * PI));
    } else {
        // Vây lưng, và chòm lửa ở chót đuôi
        float tail = smoothstep(0.86, 0.97, s);
        float direction = gl_InstanceID == 14 ? 1.0 : -tail;
        p = f.at + f.up * direction * (r * 0.8 + edge * (r * 1.15 + 0.03 + tail * 0.24)) - f.forward * edge * (0.10 + tail * 0.3);
        vNormal = vec3(0, 0, 1);
        vAt = vec2(s, edge);
        vFin = 1.0;
    }
    gl_Position = project(p);
}`, `${HEADER}${GOLD}
in vec3 vNormal;
in vec2 vAt;
in float vFin;
out vec4 color;
void main() {
    float s = vAt.x;
    float pulse = pow(0.5 + 0.5 * sin(s * 26.0 + uTime * 5.0), 8.0);
    if (vFin > 0.5) {
        float tooth = fract(s * 62.0);
        float edge = 1.0 - abs(tooth * 2.0 - 1.0);
        if (vAt.y > 0.15 + edge * 0.95) discard;
        vec3 c = mix(vec3(0.55, 0.05, 0.01), vec3(1.0, 0.62, 0.12), vAt.y) * (0.8 + pulse) + vec3(1.0, 0.8, 0.4) * smoothstep(0.75, 1.0, vAt.y) * 0.8;
        color = vec4(c, 1.0);
        return;
    }
    vec3 n = normalize(vNormal);
    float belly = smoothstep(0.17, 0.10, abs(vAt.y - 0.75));
    // Vảy so le như mái ngói
    vec2 g = vec2(s * 92.0, vAt.y * 18.0);
    float odd = mod(floor(g.x), 2.0) * 0.5;
    vec2 cell = vec2(fract(g.x), fract(g.y + odd) - 0.5);
    float scale = smoothstep(1.02, 0.55, length(vec2(cell.x, cell.y * 1.7)));
    float ridge = smoothstep(0.55, 0.95, length(vec2(cell.x, cell.y * 1.7))) * scale;
    vec3 c = gold(normalize(n + vec3((cell.x - 0.5) * 0.35, cell.y * 0.5, 0.0) * (1.0 - belly)), uTime * 0.8);
    c = c * mix(0.16, 1.0, scale) + vec3(1.0, 0.7, 0.25) * ridge * 0.35;
    float plate = smoothstep(0.0, 0.25, fract(s * 58.0));
    c = mix(c, vec3(1.0, 0.72, 0.36) * (0.25 + 0.75 * plate) * (0.35 + 0.65 * n.z), belly * 0.85);
    c += vec3(1.0, 0.28, 0.03) * (pow(1.0 - max(n.z, 0.0), 2.2) * 1.1 + pulse * 0.28);
    c *= mix(1.0, 0.75, smoothstep(0.5, 1.0, s));
    color = vec4(c, 1.0);
}`]

const head = [`${HEADER}${SPACE}
uniform vec4 uNeck; // vị trí cổ trong ảnh (0-1), rộng và cao của đầu (u)
out vec2 vUv;
void main() {
    vUv = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    vec3 at = spine(uHead - 0.012);
    vec2 a = toPx(spine(uHead - 0.05)), b = toPx(spine(uHead + 0.05)), here = toPx(at);
    float real = length(spine(uHead + 0.05) - spine(uHead - 0.05)) * uStage.z;
    vec2 x = normalize(b - a + 1e-4), y = vec2(-x.y, x.x) * (b.x >= a.x ? 1.0 : -1.0);
    float near = 8.0 / (8.0 - tilt(at).z);
    vec2 local = (vUv - uNeck.xy) * uNeck.zw * uStage.z * near;
    // Quay mặt về phía người xem thì nhìn ngắn lại
    local.x *= mix(0.42, 1.0, smoothstep(0.1, 0.8, length(b - a) / real / near));
    gl_Position = toClip(here + x * local.x + y * local.y, -(tilt(at).z + 0.18) / 8.0);
}`, `${HEADER}
uniform sampler2D uImage;
in vec2 vUv;
out vec4 color;
void main() {
    vec2 uv = vUv;
    float back = smoothstep(0.42, 0.0, uv.x);
    uv.y += sin(uv.x * 16.0 + uTime * 7.0) * 0.02 * back + sin(uv.x * 14.0 + uTime * 4.0) * 0.016 * smoothstep(0.88, 1.0, uv.x);
    vec4 c = texture(uImage, uv);
    c.rgb *= 1.0 + 0.7 * smoothstep(0.55, 1.0, max(c.r, c.g)) + 0.15 * sin(uTime * 3.0);
    if (c.a < 0.02) discard;
    color = c;
}`]

/** Dải năng lượng: nét thư pháp đầu nhọn đuôi dài, bám theo thân rồng rồi bay lại phía sau. */
const strands = [`${HEADER}${SPACE}
uniform float uSegments;
out vec2 vAt;
out float vId;
void main() {
    float id = float(gl_InstanceID), t = float(gl_VertexID >> 1) / uSegments, edge = float(gl_VertexID & 1) * 2.0 - 1.0;
    float r1 = hash(id + 1.3), r2 = hash(id + 7.9), r3 = hash(id + 13.1), r4 = hash(id + 29.7);
    bool isMane = gl_InstanceID < 26;
    float from = isMane ? -0.015 : r1 * 0.85, span = isMane ? 0.09 + 0.13 * r2 : 0.22 + 0.5 * r2;
    float s = from + t * span;
    Frame f = frameAt(uHead - s * LENGTH);
    vec3 p;
    if (isMane) {
        float fan = mix(-0.7, 3.8, r3), wave = sin(t * 7.0 - uTime * 6.0 + id) * 0.09 * t;
        p = f.at + (f.up * sin(fan) + f.side * cos(fan)) * (0.14 + pow(t, 0.8) * (0.25 + 0.5 * r4) + wave) + f.up * wave;
    } else {
        float th = r3 * 2.0 * PI + s * (7.0 + 5.0 * r4) + uTime * (0.5 + r4 * 0.5);
        float away = bodyRadius(min(s, 1.0)) + 0.04 + (0.08 + 0.6 * r4 * r4) * sin(PI * pow(t, 0.75)) + 0.35 * max(s - 0.9, 0.0);
        p = f.at + (f.up * sin(th) + f.side * cos(th)) * away;
        p += 0.07 * vec3(sin(t * 9.0 - uTime * 2.0 + id), cos(t * 8.0 - uTime * 1.7 + id * 2.0), sin(t * 7.0 + id)) * t;
    }
    float width = (isMane ? 0.05 : 0.016 + 0.075 * r1 * r1 * r1) * pow(sin(PI * pow(clamp(t, 0.001, 0.999), 0.55)), 1.1);
    vec2 here = toPx(p), next = toPx(p - f.forward * 0.05);
    vec2 d = normalize(next - here + 1e-4);
    here += vec2(-d.y, d.x) * edge * (width * uStage.z + 0.6);
    vAt = vec2(t, edge);
    vId = id;
    gl_Position = toClip(here, -(tilt(p).z + 0.02) / 8.0);
}`, `${HEADER}
in vec2 vAt;
in float vId;
out vec4 color;
void main() {
    float r = hash(vId + 41.0), t = vAt.x;
    float hair = noise(vec2(t * 10.0 - uTime * 2.6 + vId, vAt.y * 3.5 + vId * 3.0));
    float shape = exp(-vAt.y * vAt.y * 3.2) * (0.45 + 0.9 * hair);
    float runner = pow(0.5 + 0.5 * sin(t * 9.0 - uTime * 5.0 + vId * 2.0), 10.0);
    vec3 warm = mix(vec3(0.12, 1.0, 0.55), vec3(0.0, 0.42, 0.20), smoothstep(0.0, 0.7, t + (hair - 0.5) * 0.5));
    vec3 cool = mix(vec3(0.40, 0.62, 1.0), vec3(0.0, 0.14, 0.85), t);
    vec3 c = r > 0.5 ? cool : warm;
    c += vec3(0.75, 1.0, 0.88) * runner * exp(-vAt.y * vAt.y * 9.0) * 1.1;
    color = vec4(c * shape * smoothstep(1.0, 0.55, t) * 0.5, 0.0);
}`]

/** Tàn lửa: hai phần ba rơi ra từ thân rồng, còn lại bay lên khắp sân khấu. */
const sparks = [`${HEADER}${SPACE}
uniform float uScale;
uniform float uSpeed;
out float vFade;
out float vId;
void main() {
    float id = float(gl_VertexID), life = 1.6 + 2.6 * hash(id + 3.1);
    float cycle = uTime / life + hash(id + 5.7), age = fract(cycle) * life, seed = id + floor(cycle) * 17.0;
    float r1 = hash(seed + 0.7), r2 = hash(seed + 11.3), r3 = hash(seed + 23.9);
    vec2 px;
    float depth = -0.9;
    vFade = 1.0 - age / life;
    if (gl_VertexID % 3 > 0) {
        vec3 away = normalize(vec3(r1, r2, r3) - 0.5);
        vec3 p = spine(uHead - age * uSpeed - r1 * 0.95 * LENGTH) + away * (0.12 + age * 0.22);
        p += vec3(sin(age * 3.0 + id) * 0.08, age * 0.16, 0.0);
        px = toPx(p);
        depth = -tilt(p).z / 8.0;
    } else {
        px = vec2(r1 * uSize.x + sin(age * 1.3 + id) * 24.0, uSize.y * (0.5 + 0.55 * r2) - age * uSize.y * 0.1);
        vFade *= 0.75 * uIgnite;
    }
    vId = r3;
    gl_Position = toClip(px, depth);
    gl_PointSize = (1.4 + 4.4 * r2 * r2 * r2 * r2 + 1.2 * r3) * uScale * max(uStage.z / 100.0, 0.75) * 1.7;
}`, `${HEADER}
in float vFade;
in float vId;
out vec4 color;
void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float glow = pow(max(1.0 - d, 0.0), 1.8);
    vec3 c = mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.82, 0.42), vFade) * (0.7 + 0.6 * sin(uTime * 9.0 + vId * 60.0) * 0.5);
    color = vec4(c * glow * smoothstep(0.0, 0.3, vFade) * 1.5, 0.0);
}`]

const blur = [FULLSCREEN, `${HEADER}
uniform sampler2D uImage;
uniform vec2 uStep;
uniform float uCut;
in vec2 vPx;
out vec4 color;
void main() {
    vec2 uv = vec2(vPx.x, uSize.y - vPx.y) / uSize;
    vec3 sum = vec3(0);
    float total = 0.0;
    for (int i = -6; i <= 6; i++) {
        float w = exp(-float(i * i) / 14.0);
        vec3 c = min(texture(uImage, uv + uStep * float(i)).rgb, vec3(4.0));
        sum += c * smoothstep(uCut, uCut + 0.5, max(c.r, max(c.g, c.b)) + 1e-4) * w;
        total += w;
    }
    color = vec4(sum / total, 1.0);
}`]

const finish = [FULLSCREEN, `${HEADER}
uniform sampler2D uImage;
uniform sampler2D uNear;
uniform sampler2D uFar;
in vec2 vPx;
out vec4 color;
void main() {
    vec2 uv = vec2(vPx.x, uSize.y - vPx.y) / uSize;
    vec3 c = texture(uImage, uv).rgb + texture(uNear, uv).rgb * 0.4 + texture(uFar, uv).rgb * 0.5;
    c += vec3(1.0, 0.8, 0.5) * uBurst * uBurst * 0.10;
    c = max(c - 0.012, 0.0) * 0.82;
    c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
    c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 1.14);
    vec2 d = vPx / uSize - 0.5;
    c *= 1.0 - dot(d, d) * 0.7;
    c += (hash2(vPx + fract(uTime) * 60.0) - 0.5) * 0.018;
    color = vec4(c, 1.0);
}`]

export const SHADERS = { backdrop, silk, figure, mist, cup, body, head, strands, sparks, blur, finish }
