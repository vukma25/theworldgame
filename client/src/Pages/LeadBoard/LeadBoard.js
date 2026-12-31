import { useEffect, useMemo, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import {
    Alert, Box, Button, CircularProgress, FormControl, InputLabel, MenuItem, Paper, Select, ToggleButton, ToggleButtonGroup, Typography
} from '@mui/material'
import { EmojiEvents, Flag } from '@mui/icons-material'
import moment from 'moment/moment'
import BadgeAvatar from '../../Components/BadgeAvatar/BadgeAvatar'
import GoTopBtn from '../../Components/GoTopBtn/GoTopBtn'
import CustomizedMenus from '../../Components/StyledMenu/StyleMenu'
import { errorMessage } from '../../features/auth/authApi'
import { useOnline } from '../../hook/useOnline'
import api from '../../lib/api'
import { sendSignalClose } from '../../redux/features/menu'
import ReportDialog from '../../Components/ReportDialog/ReportDialog'
import Champions, { TOP } from './Champions'
import { DISPLAY } from './display'

const MAX_TOGGLES = 5
const COLUMN = { maxWidth: 760, mx: 'auto', px: 2 }
const MEDALS = ['var(--medal-1)', 'var(--medal-2)', 'var(--medal-3)']

function CardHeaderActions({ onReport }) {
    const dispatch = useDispatch()

    return (
        <CustomizedMenus hasShadow={true}>
            <MenuItem onClick={() => { dispatch(sendSignalClose()); onReport() }} disableRipple>
                <Flag />
                Báo cáo gian lận
            </MenuItem>
        </CustomizedMenus>
    )
}

function Row({ rank, player, stats: { value, unit, note, exact }, achievedAt, isMe, online, onReport }) {
    return (
        <Paper component="li" variant="outlined" sx={{
            display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 2 }, px: { xs: 1, sm: 2 }, py: 1, borderRadius: 3, listStyle: 'none',
            borderColor: isMe ? 'var(--brand-primary)' : 'var(--border)', bgcolor: isMe ? 'var(--primary-soft)' : 'var(--white)'
        }}>
            <Box sx={{ width: 28, flexShrink: 0, textAlign: 'center', fontSize: 'var(--fs-md)', fontWeight: 700 }}>
                {rank <= 3 ? <EmojiEvents titleAccess={`Hạng ${rank}`} sx={{ fontSize: 22, color: MEDALS[rank - 1] }} /> : rank}
            </Box>
            <BadgeAvatar username={player.username} src={player.avatar} frame={player.frame} online={online} id={player._id} sx={{ width: 36, height: 36, fontSize: 'var(--fs-base)', cursor: 'pointer' }} />
            <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                <Typography noWrap sx={{ fontSize: 'var(--fs-base)', fontWeight: 600 }}>{player.username}{isMe && ' (bạn)'}</Typography>
                <Typography noWrap sx={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-500)' }}>{moment(achievedAt).format('DD/MM/YYYY')}</Typography>
            </Box>
            <Box title={exact} sx={{ flexShrink: 0, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                <Typography sx={{ fontSize: 'var(--fs-md)', fontWeight: 600, color: 'var(--brand-secondary)' }}>
                    {value}{unit && <Box component="span" sx={{ ml: .5, fontSize: 'var(--fs-sm)', fontWeight: 400, color: 'var(--text-secondary)' }}>{unit}</Box>}
                </Typography>
                {note && <Typography sx={{ fontSize: 'var(--fs-sm)', color: 'var(--text-secondary)' }}>{note}</Typography>}
            </Box>
            <Box sx={{ width: 40, flexShrink: 0 }}>{!isMe && <CardHeaderActions onReport={onReport} />}</Box>
        </Paper>
    )
}

export default function LeadBoard() {
    const isOnline = useOnline()
    const user = useSelector((state) => state.auth.user)
    const [games, setGames] = useState([])
    const [board, setBoard] = useState(null)
    const [data, setData] = useState(null)
    const [error, setError] = useState(null)
    const [attempt, setAttempt] = useState(0)
    const [reporting, setReporting] = useState(null)

    useEffect(() => {
        let active = true
        setError(null)
        api.get('/leaderboard').then(
            ({ data: { games: list } }) => {
                if (!active) return
                setGames(list)
                setBoard((current) => current ?? list[0].boards[0].board)
            },
            (reason) => { if (active) setError(errorMessage(reason)) }
        )
        return () => { active = false }
    }, [attempt])

    useEffect(() => {
        if (!board) return
        let active = true
        setData(null)
        setError(null)
        api.get(`/leaderboard/${board}`).then(
            (response) => { if (active) setData(response.data) },
            (reason) => { if (active) setError(errorMessage(reason)) }
        )
        return () => { active = false }
    }, [board, attempt])

    const game = games.find(({ boards }) => boards.some((item) => item.board === board))
    const display = DISPLAY[game?.game]
    const format = (stats) => display?.stats(stats) ?? { value: '' }
    const isListed = data?.entries.some(({ player }) => player._id === user?._id)

    const top = useMemo(() => data?.entries.slice(0, TOP) ?? null, [data])

    return (
        <Box component="main" sx={{ pt: "var(--page-top)", pb: 6 }}>
            <Box sx={{ ...COLUMN, maxWidth: 1080, display: 'flex', justifyContent: 'center', mb: 2 }}>
                {game && <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 2, minHeight: 36 }}>
                    <FormControl size="small" sx={{ minWidth: 180 }}>
                        <InputLabel id="leaderboard-game" sx={{ fontSize: 'var(--fs-base)' }}>Trò chơi</InputLabel>
                        <Select
                            labelId="leaderboard-game" label="Trò chơi" value={game.game} sx={{ fontSize: 'var(--fs-base)', height: 36 }}
                            onChange={(e) => setBoard(games.find((item) => item.game === e.target.value).boards[0].board)}
                        >
                            {games.map((item) => <MenuItem key={item.game} value={item.game} sx={{ fontSize: 'var(--fs-base)' }}>{item.name}</MenuItem>)}
                        </Select>
                    </FormControl>
                    {game.boards.length > MAX_TOGGLES && <FormControl size="small" sx={{ minWidth: 160 }}>
                        <InputLabel id="leaderboard-board" sx={{ fontSize: 'var(--fs-base)' }}>Bảng</InputLabel>
                        <Select labelId="leaderboard-board" label="Bảng" value={board} sx={{ fontSize: 'var(--fs-base)', height: 36 }} onChange={(e) => setBoard(e.target.value)}>
                            {game.boards.map((item) => <MenuItem key={item.board} value={item.board} sx={{ fontSize: 'var(--fs-base)' }}>{item.label}</MenuItem>)}
                        </Select>
                    </FormControl>}
                    {game.boards.length <= MAX_TOGGLES && <ToggleButtonGroup exclusive size="small" color="primary" value={board} aria-label="Bảng xếp hạng" onChange={(e, value) => value && setBoard(value)}>
                        {game.boards.map((item) => <ToggleButton key={item.board} value={item.board} sx={{ px: 2, height: 36, fontSize: 'var(--fs-base)', textTransform: 'none' }}>{item.label}</ToggleButton>)}
                    </ToggleButtonGroup>}
                </Box>}
            </Box>
            {game && !error && <Champions entries={top} format={format} isOnline={isOnline} userId={user?._id} />}
            <Box sx={{ ...COLUMN, pt: 3 }}>
                {error && <Alert severity="error" sx={{ fontSize: 'var(--fs-base)' }} action={<Button color="inherit" onClick={() => setAttempt((n) => n + 1)}>Thử lại</Button>}>{error}</Alert>}
                {!error && !data && <Box sx={{ textAlign: 'center', py: 6 }}><CircularProgress aria-label="Đang tải" /></Box>}
                {data && data.entries.length > 0 && <>
                    <Typography sx={{ fontSize: 'var(--fs-base)', color: 'var(--ink-500)', mb: 1 }}>
                        {data.me ? `Bạn đang hạng ${data.me.rank} trên ${data.total} người.` : `${data.total} người. Bạn chưa có kỷ lục ở bảng này.`}{' '}{display?.order}
                    </Typography>
                    <Box component="ol" sx={{ display: 'flex', flexDirection: 'column', gap: 1, p: 0, m: 0 }}>
                        {data.entries.map(({ rank, player, stats, achievedAt }) => (
                            <Row key={player._id} rank={rank} player={player} stats={format(stats)} achievedAt={achievedAt} isMe={player._id === user?._id} online={isOnline(player._id)} onReport={() => setReporting({ player, value: format(stats) })} />
                        ))}
                        {data.me && !isListed && <Row rank={data.me.rank} player={user} stats={format(data.me.stats)} achievedAt={data.me.achievedAt} isMe online />}
                    </Box>
                </>}
            </Box>
            {reporting && <ReportDialog
                subject={{ kind: 'user', userId: reporting.player._id }} title={`Báo cáo ${reporting.player.username}`} initialCategory="cheating"
                initialDetail={`${game.name} ${game.boards.find((item) => item.board === board).label}: ${[reporting.value.value, reporting.value.unit].filter(Boolean).join(' ')}`}
                onClose={() => setReporting(null)}
            />}
            <GoTopBtn />
        </Box>
    )
}
