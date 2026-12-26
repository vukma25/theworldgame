/** 84300 → "1m 24s", hoặc "1 phút 24 giây" với `long`. Bỏ phần lẻ chứ không làm tròn lên, để không hiện thời gian xấu hơn thực tế. */
export const formatDuration = (ms, long = false) => {
    const total = Math.floor(ms / 1000)
    const minutes = Math.floor(total / 60)
    const seconds = total % 60
    const [m, s] = long ? [' phút', ' giây'] : ['m', 's']
    return [minutes && `${minutes}${m}`, (seconds || !minutes) && `${seconds}${s}`].filter(Boolean).join(' ')
}
