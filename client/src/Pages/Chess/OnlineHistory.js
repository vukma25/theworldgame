import { useMemo } from 'react'
import { Chess } from 'chess.js'
import Summary from '../../Components/Online/Summary'
import images from './pieceImages'
import { fromUci } from './rules'
import { readPlacement, toScreen } from './position'

const DARK = Array.from({ length: 64 }, (_, i) => [i % 8, Math.floor(i / 8)]).filter(([x, y]) => (x + y) % 2)

function Thumbnail({ match: { moves, seat } }) {
    const placement = useMemo(() => {
        const chess = new Chess()
        moves.forEach((uci) => chess.move(fromUci(uci)))
        return Object.entries(readPlacement(chess.fen()))
    }, [moves])
    const orientation = seat === 0 ? 'w' : 'b'
    return (
        <svg className="chess-thumb" viewBox="0 0 8 8" aria-hidden="true">
            <path d={DARK.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join('')} />
            {placement.map(([square, piece]) => {
                const [x, y] = toScreen(square, orientation)
                return <image key={square} href={images[piece]} x={x} y={y} width="1" height="1" />
            })}
        </svg>
    )
}

export default function OnlineHistory({ pool, onOpen }) {
    return <Summary key={pool} pool={pool} Thumbnail={Thumbnail} onOpen={onOpen} emptyNote="Điểm tính theo Elo: thắng người mạnh hơn được nhiều điểm hơn." />
}
