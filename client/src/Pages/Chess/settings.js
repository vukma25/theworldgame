import { useCallback, useState } from 'react'

const STORAGE_KEY = 'chess-theme'
export const DEFAULT_SETTINGS = {
    showHints: true,
    autoRotate: false,
    animation: true,
    showCoordinates: true,
    showBorder: true,
    sound: true,
    lightSquareColor: '#FFFFFF',
    darkSquareColor: '#5B7FD6'
}

const read = () => {
    try {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) }
    } catch {
        return DEFAULT_SETTINGS
    }
}

/** Cài đặt bàn cờ, lưu trong trình duyệt. */
export const useSettings = () => {
    const [settings, setSettings] = useState(read)
    const change = useCallback((patch) => setSettings((current) => {
        const next = { ...current, ...patch }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
        return next
    }), [])
    return [settings, change]
}
