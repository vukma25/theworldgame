import shotUrl from '../../assets/sound/tank-battle/gunshot.mp3'
import blastUrl from '../../assets/sound/tank-battle/tank_shot.mp3'
import engineUrl from '../../assets/sound/tank-battle/tank_move_sound_effect.mp3'

/**
 * Âm thanh của ván. Bắn rất nhanh nên mỗi tiếng dùng vài bản phát xoay vòng để tiếng sau không cắt tiếng trước.
 * Trình duyệt chặn âm thanh khi người dùng chưa chạm vào trang, bỏ qua là được.
 */
const createVoice = (url, volume, copies) => {
    const voices = Array.from({ length: copies }, () => Object.assign(new Audio(url), { volume, preload: 'auto' }))
    let next = 0
    return () => {
        const audio = voices[next]
        next = (next + 1) % copies
        audio.currentTime = 0
        audio.play()?.catch(() => {})
    }
}

export const createSounds = () => {
    const shot = createVoice(shotUrl, 0.25, 6)
    const enemyShot = createVoice(shotUrl, 0.08, 6)
    const blast = createVoice(blastUrl, 0.4, 3)
    const engine = Object.assign(new Audio(engineUrl), { volume: 0.12, loop: true, preload: 'auto' })
    let isMuted = false
    let isDriving = false

    const drive = (next) => {
        const wanted = next && !isMuted
        if (wanted === isDriving) return
        isDriving = wanted
        if (wanted) engine.play()?.catch(() => {})
        else engine.pause()
    }
    return {
        mute: (next) => {
            isMuted = next
            if (next) drive(false)
        },
        /** Tiếng máy khi xe người chơi đang chạy. */
        drive,
        play: (events, playerId) => {
            if (isMuted) return
            const shots = events.filter(({ type }) => type === 'shot')
            if (shots.some(({ id }) => id === playerId)) shot()
            else if (shots.length) enemyShot()
            if (events.some(({ type }) => type === 'kill')) blast()
        },
    }
}
