const GREEN = 'var(--brand-primary)'
const BLUE = 'var(--brand-secondary)'
const WHITE = 'var(--white)'

const line = (stroke, strokeWidth) => ({ fill: 'none', stroke, strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round' })

/** Hình trên khung 64 × 64. Khối chính màu trắng, một điểm nhấn xanh dương, phần chìm là trắng mờ. */
const GLYPHS = {
    chess: <>
        <path d="M26.5 29h11c.3 6 2 10 5.5 14H21c3.5-4 5.200-8 5.5-14z" fill={WHITE} />
        <rect x="21.5" y="27" width="21" height="5.5" rx="2.75" fill={WHITE} />
        <circle cx="32" cy="20.5" r="8.5" fill={WHITE} />
        <rect x="16" y="42" width="32" height="9" rx="4.5" fill={BLUE} />
    </>,
    caro: <>
        <path d="M17 17l10 10M27 17L17 27" {...line(WHITE, 5.5)} />
        <circle cx="42" cy="22" r="5.8" {...line(BLUE, 5.5)} />
        <circle cx="22" cy="42" r="5.8" {...line(BLUE, 5.5)} />
        <path d="M37 37l10 10M47 37L37 47" {...line(WHITE, 5.5)} />
    </>,
    minesweeper: <>
        <path d="M41 23C42.5 15.5 50 15 50.5 21.5" {...line(BLUE, 4)} />
        <rect x="33" y="20.5" width="11" height="9" rx="2.5" transform="rotate(45 38.5 25)" fill={WHITE} />
        <circle cx="28.5" cy="36.5" r="14.5" fill={WHITE} />
        <path d="M20.5 36.5a8 8 0 0 1 8-8" {...line(GREEN, 3.5)} />
    </>,
    sudoku: <>
        <rect x="13" y="13" width="18" height="18" rx="5" fill={WHITE} />
        <rect x="33" y="13" width="18" height="18" rx="5" fill={WHITE} opacity=".45" />
        <rect x="13" y="33" width="18" height="18" rx="5" fill={WHITE} opacity=".45" />
        <rect x="33" y="33" width="18" height="18" rx="5" fill={WHITE} />
        <path d="M20 19.5l3-2v9.5" {...line(BLUE, 3)} />
        <circle cx="42" cy="40" r="2.9" {...line(BLUE, 3)} />
        <path d="M44.9 40c0 3.5-1.2 5.5-3.4 7" {...line(BLUE, 3)} />
    </>,
    wordle: <>
        <rect x="15" y="13" width="34" height="25" rx="7" fill={WHITE} />
        <path d="M23.5 20.5l4 10.5 4.5-8.5 4.5 8.5 4-10.5" {...line(BLUE, 3.8)} />
        <rect x="15" y="41.5" width="10" height="9.5" rx="3" fill={WHITE} />
        <rect x="27" y="41.5" width="10" height="9.5" rx="3" fill={WHITE} opacity=".45" />
        <rect x="39" y="41.5" width="10" height="9.5" rx="3" fill={BLUE} />
    </>,
    memory: <>
        <rect x="14.5" y="16" width="21" height="29" rx="5.5" transform="rotate(-12 25 30.5)" fill={BLUE} />
        <rect x="28" y="19" width="21" height="29" rx="5.5" transform="rotate(8 38.5 33.5)" fill={WHITE} />
        <rect x="33.8" y="28.8" width="9.4" height="9.4" rx="2.6" transform="rotate(53 38.5 33.5)" fill={GREEN} />
    </>,
    fastfinger: <>
        <rect x="14" y="17" width="36" height="35" rx="10" fill={WHITE} opacity=".45" />
        <rect x="14" y="12.5" width="36" height="33" rx="10" fill={WHITE} />
        <path d="M34 19.5l-8 11h5.5l-1.5 8 8-11h-5.5z" fill={BLUE} stroke={BLUE} strokeWidth="2.5" strokeLinejoin="round" />
    </>,
    snake: <>
        <path d="M17 46h21.5a7 7 0 0 0 0-14h-13a7 7 0 0 1 0-14H31" {...line(WHITE, 8.5)} />
        <circle cx="33" cy="18" r="6.2" fill={WHITE} />
        <circle cx="34" cy="16.8" r="2" fill={BLUE} />
        <circle cx="47.5" cy="18" r="4" fill={BLUE} />
    </>,
    'tank-battle': <>
        <path d="M36 25.5h14" {...line(WHITE, 5)} />
        <rect x="20" y="18.5" width="20" height="14" rx="6" fill={WHITE} />
        <rect x="14" y="29.5" width="36" height="9" rx="4.5" fill={WHITE} />
        <rect x="12" y="36.5" width="40" height="13.5" rx="6.75" fill={BLUE} />
        {[21, 32, 43].map((x) => <circle key={x} cx={x} cy="43.25" r="2.9" fill={WHITE} />)}
    </>
}

/** Logo của một trò chơi, `name` là đường dẫn trang chơi bỏ dấu "/". Cỡ đi theo font-size của thẻ chứa. */
export default function GameIcon({ name }) {
    return (
        <svg className="game-logo" viewBox="0 0 64 64" width="1em" height="1em" aria-hidden="true" focusable="false">
            <rect width="64" height="64" rx="17" fill={GREEN} />
            {GLYPHS[name]}
        </svg>
    )
}
