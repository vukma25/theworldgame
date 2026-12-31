import { useEffect, useRef } from 'react'
import { BACK, FIRE, FORWARD, SKILL, STRAFE_LEFT, STRAFE_RIGHT, TURN_LEFT, TURN_RIGHT } from './world'

const KEYS = {
    KeyW: FORWARD, ArrowUp: FORWARD,
    KeyS: BACK, ArrowDown: BACK,
    KeyA: TURN_LEFT, ArrowLeft: TURN_LEFT,
    KeyD: TURN_RIGHT, ArrowRight: TURN_RIGHT,
    KeyQ: STRAFE_LEFT, KeyE: STRAFE_RIGHT,
    Space: FIRE, KeyF: SKILL,
}

/**
 * Bàn phím điều khiển xe. `isPlaying()` sai thì phím để trang dùng như thường.
 * press(buttons): các phím đang giữ vừa đổi. onOtherKey(event): phím không phải để lái. onLeave(): người chơi rời cửa sổ.
 */
export const useTankKeys = (handlers) => {
    const latest = useRef(handlers)
    latest.current = handlers

    useEffect(() => {
        const held = new Set()
        const send = () => latest.current.press([...held].reduce((all, code) => all | KEYS[code], 0))
        const onKeyDown = (event) => {
            if (event.ctrlKey || event.metaKey || event.altKey || event.target.closest?.('input, textarea')) return
            if (!latest.current.isPlaying() || !(event.code in KEYS)) {
                latest.current.onOtherKey?.(event)
                return
            }
            // Chặn cuộn trang, và chặn phím cách bấm nhầm nút đang được chọn
            event.preventDefault()
            if (event.repeat && held.has(event.code)) return
            held.add(event.code)
            send()
        }
        const onKeyUp = (event) => {
            // Nút đang được chọn sẽ tự bấm khi nhả phím cách, nên trong ván phải chặn cả lúc nhả
            if (latest.current.isPlaying() && event.code in KEYS) event.preventDefault()
            if (held.delete(event.code)) send()
        }
        const onLeave = () => {
            held.clear()
            send()
            latest.current.onLeave?.()
        }
        const onHide = () => { if (document.hidden) onLeave() }
        window.addEventListener('keydown', onKeyDown)
        window.addEventListener('keyup', onKeyUp)
        window.addEventListener('blur', onLeave)
        document.addEventListener('visibilitychange', onHide)
        return () => {
            window.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('keyup', onKeyUp)
            window.removeEventListener('blur', onLeave)
            document.removeEventListener('visibilitychange', onHide)
        }
    }, [])
}
