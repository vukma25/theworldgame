import { useEffect } from 'react'
import { useSelector } from 'react-redux'
import { ThemeProvider } from '@mui/material/styles'
import { festivalOf, muiThemeOf } from './themes'
import '../assets/styles/Festival.css'

const FLAKES = 16
// Rải đều theo bề ngang, mỗi mảnh một cỡ và tốc độ riêng. Độ trễ âm để vừa mở trang đã có đủ
const flakes = Array.from({ length: FLAKES }, (_, i) => {
    const size = 12 + ((i * 7) % 5) * 3
    const seconds = 13 + ((i * 5) % 7) * 2
    return { left: `${((i * 61) % 100) + 1}%`, width: size, height: size, opacity: .45 + ((i * 3) % 4) * .12, animationDuration: `${seconds}s`, animationDelay: `${-((i * 11) % seconds)}s` }
})

export const useFestival = () => festivalOf(useSelector((state) => state.site.theme))

/** Đổi màu cả trang theo ngày lễ đang bật. */
export function FestivalProvider({ children }) {
    const id = useSelector((state) => state.site.theme)
    const festival = festivalOf(id)
    useEffect(() => {
        if (!festival) return
        document.documentElement.dataset.festival = id
        return () => { delete document.documentElement.dataset.festival }
    }, [festival, id])
    return <ThemeProvider theme={muiThemeOf(id)}>{children}</ThemeProvider>
}

export const Garland = () => <div className="festival-garland" aria-hidden="true" />

export const Fall = () => <div className="festival-fall" aria-hidden="true">{flakes.map((style, i) => <i key={i} style={style} />)}</div>
