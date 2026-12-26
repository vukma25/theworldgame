import { useState, useEffect } from 'react'
import { useSelector } from 'react-redux'

const formatTime = (time) => {
    const minute = Math.floor(time / 60)
    const second = time % 60
    return `${minute.toString().padStart(2, '0')}:${second.toString().padStart(2, '0')}`;
}

/** Tính từ lúc bắt đầu chứ không đếm từng giây, nên không bị lệch khi tab chạy nền. */
export default function Timer({ duration, endGame }) {
    const startTime = useSelector((state) => state.fastfinger.startTime)
    const [timeLeft, setTimeLeft] = useState(duration)

    useEffect(() => {
        const timer = setInterval(() => {
            const remain = startTime + duration * 1000 - Date.now()
            setTimeLeft(Math.max(Math.ceil(remain / 1000), 0))
            if (remain > 0) return
            clearInterval(timer)
            endGame()
        }, 100)
        return () => clearInterval(timer)
    }, [startTime, duration, endGame])

    return <strong className={timeLeft < 10 ? 'is-low' : undefined}>{formatTime(timeLeft)}</strong>
}
