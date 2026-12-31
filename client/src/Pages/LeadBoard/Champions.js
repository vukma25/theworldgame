import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Avatar, IconButton, Tooltip, useMediaQuery } from '@mui/material'
import { Pause, PlayArrow, Replay } from '@mui/icons-material'
import { FrameImage } from '../../Components/AvatarFrame/AvatarFrame'
import stringAvatar from '../../lib/avatar'
import { layoutOf } from './arena/layout'
import '../../assets/styles/Champions.css'

export const TOP = 5

/**
 * Sân khấu của những người đứng đầu: rồng năng lượng bay quanh cúp, mỗi hạng là một chiến tướng.
 * entries: null khi đang tải. Máy không vẽ được WebGL thì còn nền tĩnh và các bảng tên.
 */
export default function Champions({ entries, format, isOnline, userId }) {
    const isStill = useMediaQuery('(prefers-reduced-motion: reduce)', { noSsr: true })
    const hostRef = useRef(null)
    const arenaRef = useRef(null)
    const [layout, setLayout] = useState(null)
    const [isReady, setIsReady] = useState(false)
    const [isPaused, setIsPaused] = useState(false)
    const [isVisible, setIsVisible] = useState(true)
    const [shown, setShown] = useState(0)
    const isPausedRef = useRef(false)
    isPausedRef.current = isPaused

    // Kích thước quyết định cả hình vẽ lẫn vị trí bảng tên
    useEffect(() => {
        const observer = new ResizeObserver(([{ contentRect: { width, height } }]) => {
            if (width && height) setLayout({ width, height, ...layoutOf(width, height) })
        })
        observer.observe(hostRef.current)
        return () => observer.disconnect()
    }, [])

    // Phần vẽ tải riêng, để danh sách hiện ra trước
    useEffect(() => {
        const host = hostRef.current
        let isActive = true
        let arena = null
        let canvas = null
        const fail = () => {
            if (!isActive) return
            canvas?.remove()
            arenaRef.current = null
            setIsReady(false)
            setShown(TOP)
        }
        import('./arena/scene').then(({ createArena }) => {
            if (!isActive) return
            canvas = document.createElement('canvas')
            canvas.className = 'champions__canvas'
            canvas.setAttribute('aria-hidden', 'true')
            arena = createArena(canvas, { isStill, onShown: setShown, onLost: fail })
            host.prepend(canvas)
            arenaRef.current = arena
            setIsReady(true)
        }).catch(fail)
        return () => {
            isActive = false
            arenaRef.current = null
            setIsReady(false)
            arena?.destroy()
            canvas?.remove()
            setShown(0)
        }
    }, [isStill])

    useLayoutEffect(() => {
        if (isReady && layout) arenaRef.current?.resize(layout.width, layout.height)
    }, [isReady, layout])

    // Mỗi lần có danh sách mới thì các tướng bước ra lại, bảng tên hiện cùng lúc với tướng của mình
    useLayoutEffect(() => {
        if (isReady) arenaRef.current?.reveal(entries?.length ?? 0, isPausedRef.current)
    }, [isReady, entries])

    // Chỉ vẽ khi người xem đang nhìn thấy
    useEffect(() => {
        let isInView = true
        const update = () => setIsVisible(isInView && !document.hidden)
        const observer = new IntersectionObserver(([{ isIntersecting }]) => {
            isInView = isIntersecting
            update()
        })
        observer.observe(hostRef.current)
        document.addEventListener('visibilitychange', update)
        return () => {
            observer.disconnect()
            document.removeEventListener('visibilitychange', update)
        }
    }, [])
    useEffect(() => {
        const arena = arenaRef.current
        if (!isReady || !layout || !arena) return
        if (isVisible && !isPaused) arena.start()
        else arena.stop()
    }, [isReady, layout, isVisible, isPaused])

    const replay = () => {
        arenaRef.current?.replay()
        setIsPaused(false)
    }

    return (
        <section ref={hostRef} className={`champions${layout?.isNarrow ? ' champions--narrow' : ''}`} aria-label={`Top ${TOP}`}>
            {layout && entries && <ol className="champions__list">
                {entries.map(({ rank, player, stats }, index) => {
                    const isMe = player._id === userId
                    const { x, y } = layout.plates[index]
                    const { value, unit, note, exact } = format(stats)
                    return (
                        <li key={player._id} className={`champions__plate champions__plate--${index + 1}${index >= TOP - shown ? ' champions__plate--in' : ''}${isMe ? ' champions__plate--me' : ''}`} style={{ left: x, top: y }}>
                            <Link to={isMe ? '/profile' : `/profile/${player._id}`} title={player.username}>
                                <span className="champions__avatar">
                                    <Avatar alt="" src={player.avatar || undefined} {...stringAvatar(player.username, { width: '100%', height: '100%', fontSize: 'inherit' })} />
                                    <FrameImage frame={player.frame} />
                                    {isOnline(player._id) && <span className="champions__online" role="img" aria-label="Đang online" />}
                                </span>
                                <span className="champions__rank">Hạng {rank}{isMe && ' · Bạn'}</span>
                                <strong className="champions__name">{player.username}</strong>
                                <span className="champions__value" title={exact}><b>{value}{unit && ` ${unit}`}</b>{note && <small>{note}</small>}</span>
                            </Link>
                        </li>
                    )
                })}
            </ol>}
            {entries?.length === 0 && <p className="champions__empty">Chưa có ai trên bảng này. Hãy là người đầu tiên!</p>}
            {isReady && !isStill && <div className="champions__controls">
                <Tooltip title={isPaused ? 'Chạy tiếp' : 'Tạm dừng'}>
                    <IconButton aria-label={isPaused ? 'Chạy tiếp hiệu ứng' : 'Tạm dừng hiệu ứng'} onClick={() => setIsPaused(!isPaused)}>{isPaused ? <PlayArrow /> : <Pause />}</IconButton>
                </Tooltip>
                <Tooltip title="Xem lại màn mở đầu">
                    <IconButton aria-label="Xem lại màn mở đầu" onClick={replay}><Replay /></IconButton>
                </Tooltip>
            </div>}
        </section>
    )
}
