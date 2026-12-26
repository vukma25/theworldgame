import move from '../../assets/sound/chess/moveSelf.mp3'
import capture from '../../assets/sound/chess/capture.mp3'
import castle from '../../assets/sound/chess/castle.mp3'
import check from '../../assets/sound/chess/moveCheck.mp3'

const sounds = Object.fromEntries(Object.entries({ move, capture, castle, check }).map(([name, url]) => {
    const audio = new Audio(url)
    audio.preload = 'auto'
    return [name, audio]
}))

/** Tiếng của một nước đi: chiếu được ưu tiên, rồi đến nhập thành và ăn quân. */
export const playMove = ({ isCheck, isCastle, captured }) => {
    const audio = sounds[(isCheck && 'check') || (isCastle && 'castle') || (captured && 'capture') || 'move']
    audio.currentTime = 0
    // Trình duyệt chặn âm thanh khi người dùng chưa chạm vào trang, bỏ qua là được
    audio.play()?.catch(() => {})
}
