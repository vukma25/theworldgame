import { memo, useEffect, useRef, useState } from 'react'
import { Button, IconButton, Tooltip } from '@mui/material'
import {
    ChevronLeftRounded, ChevronRightRounded, ContentCopyRounded, FirstPageRounded, FlagRounded, GestureRounded, HandshakeRounded,
    LastPageRounded, LightbulbOutlined, QueryStatsRounded, SettingsRounded, SwapVertRounded, UndoRounded
} from '@mui/icons-material'

const MoveList = memo(function MoveList({ plies, index, onView }) {
    const list = useRef(null)
    useEffect(() => {
        // Chỉ cuộn trong khung danh sách, không cuộn cả trang
        const box = list.current
        const item = box.querySelector('[aria-current]')
        // Màn hình hẹp danh sách nằm ngang, nên canh giữa theo cả hai chiều
        box.scrollTo(item ? { left: item.offsetLeft - box.clientWidth / 2, top: item.offsetTop - box.clientHeight / 2 } : { left: 0, top: 0 })
    }, [index, plies.length])

    return (
        <div ref={list} className="chess-moves">
            {!plies.length && <p>Các nước đi sẽ hiện ở đây.</p>}
            {plies.map(({ san }, i) => [
                i % 2 === 0 && <span key={`n${i}`} className="chess-moves__number">{i / 2 + 1}.</span>,
                <button key={i} type="button" aria-current={i === index ? 'step' : undefined} onClick={() => onView(i)}>{san}</button>
            ])}
        </div>
    )
})

const Tool = ({ label, icon: Icon, ...props }) => (
    <Tooltip title={label}>
        <span><IconButton aria-label={label} {...props}><Icon sx={{ fontSize: 26 }} /></IconButton></span>
    </Tooltip>
)

export default function GamePanel({
    plies, index, onView, result, type, status, canOfferDraw, canUndo, onUndo, onHint, isHinting, onFlip, isDrawing, onDrawing, onSettings,
    onResign, onDraw, isAnalysing, onAnalyse, onRematch, onNewGame, onCopy
}) {
    const [isConfirming, setIsConfirming] = useState(null)
    useEffect(() => {
        if (!isConfirming) return
        const timer = setTimeout(() => setIsConfirming(null), 4000)
        return () => clearTimeout(timer)
    }, [isConfirming])
    const confirm = (name, action) => () => {
        if (isConfirming === name) action()
        setIsConfirming(isConfirming === name ? null : name)
    }
    const last = plies.length - 1
    const isOnline = type === 'online'
    const hasHelp = type === 'bot' || type === 'local'
    const drawLabel = isOnline ? 'Xin hòa' : 'Đồng ý hòa'

    return (
        <section className="chess-panel chess-game">
            <div className="chess-tools">
                {hasHelp && <Tool label="Đi lại" icon={UndoRounded} disabled={!canUndo} onClick={onUndo} />}
                {hasHelp && !result && <Tool label="Gợi ý" icon={LightbulbOutlined} disabled={isHinting} onClick={onHint} />}
                <Tool label="Xoay bàn" icon={SwapVertRounded} onClick={onFlip} />
                <Tool label="Vẽ mũi tên" icon={GestureRounded} aria-pressed={isDrawing} onClick={onDrawing} />
                <Tool label="Cài đặt" icon={SettingsRounded} onClick={onSettings} />
            </div>
            <MoveList plies={plies} index={index} onView={onView} />
            <div className="chess-tools">
                <Tool label="Về đầu ván" icon={FirstPageRounded} disabled={index < 0} onClick={() => onView(-1)} />
                <Tool label="Nước trước" icon={ChevronLeftRounded} disabled={index < 0} onClick={() => onView(index - 1)} />
                <Tool label="Nước sau" icon={ChevronRightRounded} disabled={index >= last} onClick={() => onView(index + 1)} />
                <Tool label="Tới cuối ván" icon={LastPageRounded} disabled={index >= last} onClick={() => onView(last)} />
            </div>
            {status}
            <div className="chess-actions">
                {result ? <>
                    {type !== 'review' && <Button variant="contained" onClick={onRematch}>{isOnline ? 'Đối thủ mới' : 'Đấu lại'}</Button>}
                    <Button variant="outlined" onClick={onNewGame}>{(isOnline && 'Về menu') || (type === 'review' ? 'Quay lại' : 'Ván mới')}</Button>
                    <Button variant={isAnalysing ? 'contained' : 'outlined'} color="success" startIcon={<QueryStatsRounded />} aria-pressed={isAnalysing} onClick={onAnalyse}>Phân tích</Button>
                    <Button variant="outlined" color="inherit" startIcon={<ContentCopyRounded />} onClick={onCopy}>Sao chép PGN</Button>
                </> : <>
                    <Button variant={isConfirming === 'resign' ? 'contained' : 'outlined'} color="error" startIcon={<FlagRounded />} onClick={confirm('resign', onResign)}>
                        {isConfirming === 'resign' ? 'Bấm lần nữa' : 'Đầu hàng'}
                    </Button>
                    {type === 'bot'
                        ? <Button variant="outlined" color="inherit" startIcon={<ContentCopyRounded />} onClick={onCopy}>Sao chép PGN</Button>
                        : <Button variant={isConfirming === 'draw' ? 'contained' : 'outlined'} color="inherit" startIcon={<HandshakeRounded />} disabled={isOnline && !canOfferDraw} onClick={confirm('draw', onDraw)}>
                            {isConfirming === 'draw' ? 'Bấm lần nữa' : drawLabel}
                        </Button>}
                </>}
            </div>
        </section>
    )
}
