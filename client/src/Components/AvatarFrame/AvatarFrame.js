import '../../assets/styles/AvatarFrame.css'

// Trùng với server/modules/shop/items.js. Hình vẽ bằng scripts/build-frames.js, nạp trong AvatarFrame.css
const FRAMES = ['wood', 'earth', 'water', 'metal', 'fire', 'tet']

/** Khung phủ lên phần tử cha (cha phải là hình tròn và có position). Mã lạ thì không vẽ gì. */
export function FrameImage({ frame }) {
    if (!FRAMES.includes(frame)) return null
    return <span className={`avatar-frame__image avatar-frame__image--${frame}`} aria-hidden="true" />
}

/** Bọc quanh một avatar để đeo khung cho nó. */
export default function AvatarFrame({ frame, children }) {
    if (!FRAMES.includes(frame)) return children
    return <span className="avatar-frame">{children}<FrameImage frame={frame} /></span>
}
