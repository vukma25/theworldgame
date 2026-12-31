import { useCallback, useEffect, useState } from 'react'
import { Alert, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField } from '@mui/material'
import Choice from '../../Components/Choice/Choice'
import { findGame } from '../../Components/Navbar/Static/Links'
import { errorMessage } from '../../features/auth/authApi'
import { useAdmin } from './AdminGate'
import { adminApi } from './adminApi'
import { formatTime } from './labels'
import { Tag } from './parts'

const FOREVER = 'forever'
const DURATIONS = [[1, '1 giờ'], [6, '6 giờ'], [24, '1 ngày'], [72, '3 ngày'], [168, '7 ngày'], [FOREVER, 'Tới khi gỡ']]
const MIN = 5

/** Chạy một thao tác: khóa nút trong lúc chờ, giữ lỗi để hiện tại chỗ. Trả về true nếu xong. */
const useSubmit = (request) => {
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const submit = async (body) => {
        setBusy(true)
        setError('')
        try {
            await request(body)
            return true
        } catch (failure) {
            setError(errorMessage(failure))
            return false
        } finally {
            setBusy(false)
        }
    }
    return { busy, error, submit }
}

function Announce({ onSubmit }) {
    const [content, setContent] = useState('')
    const [level, setLevel] = useState('info')
    const [hours, setHours] = useState(24)
    const { busy, error, submit } = useSubmit(onSubmit)

    const send = async (event) => {
        event.preventDefault()
        if (await submit({ content: content.trim(), level, hours: hours === FOREVER ? null : hours })) setContent('')
    }
    return (
        <form onSubmit={send}>
            <Stack spacing={2}>
                <TextField
                    label="Nội dung" multiline minRows={2} value={content} onChange={(event) => setContent(event.target.value)}
                    slotProps={{ htmlInput: { maxLength: 300 } }} helperText={`${content.length}/300. Mọi người đều thấy, kể cả khách.`}
                />
                <Choice label="Loại" value={level} onChange={setLevel} options={[['info', 'Thông tin'], ['warning', 'Cảnh báo']]} />
                <TextField select size="small" label="Hiện trong" value={hours} onChange={(event) => setHours(event.target.value)}>
                    {DURATIONS.map(([key, label]) => <MenuItem key={key} value={key}>{label}</MenuItem>)}
                </TextField>
                {error && <Alert severity="error">{error}</Alert>}
                <Button type="submit" variant="contained" disabled={busy || content.trim().length < MIN}>Đăng thông báo</Button>
            </Stack>
        </form>
    )
}

function Announcement({ item, onEnd }) {
    const { busy, error, submit } = useSubmit(onEnd)
    return (
        <li>
            <span className="admin-lines__head">
                {item.isLive ? <Tag tone="green">Đang hiện</Tag> : <Tag>Đã hết</Tag>}
                {item.level === 'warning' && <Tag tone="amber">Cảnh báo</Tag>}
                {item.isLive && <Button size="small" color="error" disabled={busy} onClick={() => submit()}>Gỡ</Button>}
            </span>
            <span>{item.content}</span>
            <small>{item.by?.username ?? 'Tài khoản đã xóa'}, {formatTime(item.createdAt)}, {item.endsAt ? `hiện đến ${formatTime(item.endsAt)}` : 'hiện tới khi gỡ'}</small>
            {error && <Alert severity="error">{error}</Alert>}
        </li>
    )
}

function GameDialog({ game: { name, closed }, onSubmit, onClose }) {
    const [message, setMessage] = useState('')
    const [reason, setReason] = useState('')
    const { busy, error, submit } = useSubmit(onSubmit)

    const send = async (event) => {
        event.preventDefault()
        if (await submit({ reason: reason.trim(), ...(!closed && { message: message.trim() }) })) onClose()
    }
    return (
        <Dialog open onClose={busy ? undefined : onClose} maxWidth="xs" fullWidth>
            <form onSubmit={send}>
                <DialogTitle>{closed ? 'Mở lại' : 'Tạm đóng'} {name}</DialogTitle>
                <DialogContent>
                    <Stack spacing={2}>
                        <p>{closed ? 'Mọi người chơi lại được ngay.' : 'Không ai mở được ván mới. Ván đang chơi vẫn được chơi nốt, người đang tìm trận bị đưa ra khỏi hàng chờ.'}</p>
                        {!closed && <TextField
                            label="Lời nhắn cho người chơi" multiline value={message} onChange={(event) => setMessage(event.target.value)}
                            slotProps={{ htmlInput: { maxLength: 200 } }} helperText="Không bắt buộc, ví dụ: Mở lại lúc 20 giờ."
                        />}
                        <TextField
                            label="Lý do" multiline required value={reason} onChange={(event) => setReason(event.target.value)}
                            slotProps={{ htmlInput: { maxLength: 500 } }} helperText="Ít nhất 5 ký tự, chỉ lưu trong nhật ký."
                        />
                        {error && <Alert severity="error">{error}</Alert>}
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={onClose} disabled={busy}>Hủy</Button>
                    <Button type="submit" variant="contained" color={closed ? 'primary' : 'error'} disabled={busy || reason.trim().length < MIN}>{closed ? 'Mở lại' : 'Tạm đóng'}</Button>
                </DialogActions>
            </form>
        </Dialog>
    )
}

/** Giao diện ngày lễ: bấm một nút là cả trang đổi theo, kể cả người đang mở sẵn. */
function Themes({ themes, current, onChange }) {
    const { busy, error, submit } = useSubmit(onChange)
    const options = [{ theme: null, name: 'Giao diện thường' }, ...themes]
    return (
        <>
            <p className="festival-note">Bật lên là mọi người thấy ngay, kể cả khách. Mỗi lúc chỉ bật được một giao diện.</p>
            {error && <Alert severity="error">{error}</Alert>}
            <ul className="festival-options">
                {options.map(({ theme, name }) => {
                    const isOn = theme === (current?.theme ?? null)
                    return (
                        <li key={name} className={`festival-option${isOn ? ' festival-option--on' : ''}`}>
                            <div className="festival-option__view" data-festival={theme ?? undefined} />
                            <div className="festival-option__foot">
                                <strong>{name}</strong>
                                {isOn ? <Tag tone="green">Đang dùng</Tag> : <Button size="small" variant="contained" disabled={busy} onClick={() => submit(theme)} aria-label={`Bật ${name}`}>Bật</Button>}
                            </div>
                        </li>
                    )
                })}
            </ul>
            {current && <small className="festival-note">{current.by?.username ?? 'Tài khoản đã xóa'} bật lúc {formatTime(current.at)}</small>}
        </>
    )
}

export default function Site() {
    const { call } = useAdmin()
    const [data, setData] = useState(null)
    const [error, setError] = useState('')
    const [target, setTarget] = useState(null)

    const load = useCallback(() => {
        setError('')
        call(adminApi.site).then(setData, (failure) => setError(errorMessage(failure)))
    }, [call])
    useEffect(() => { load() }, [load])

    if (!data) return <p className="admin-note">{error ? <>{error} <Button size="small" onClick={load}>Thử lại</Button></> : <CircularProgress size={24} aria-label="Đang tải" />}</p>

    // Mọi thao tác đều trả về trạng thái mới của cả trang
    const act = (request) => async (body) => setData(await call(() => request(body)))
    return (
        <div className="admin-columns">
            <section className="app-card admin-card" style={{ gridColumn: '1 / -1' }}>
                <h3>Giao diện ngày lễ</h3>
                <Themes themes={data.themes} current={data.theme} onChange={act(adminApi.changeTheme)} />
            </section>
            <section className="app-card admin-card">
                <h3>Thông báo chung</h3>
                <Announce onSubmit={act(adminApi.announce)} />
                {data.announcements.length > 0 && (
                    <ul className="admin-lines">
                        {data.announcements.map((item) => <Announcement key={item._id} item={item} onEnd={act(() => adminApi.endAnnouncement(item._id))} />)}
                    </ul>
                )}
            </section>
            <section className="app-card admin-card">
                <h3>Trò chơi</h3>
                <ul className="admin-lines">
                    {data.games.map((game) => (
                        <li key={game.game} className="admin-game">
                            <span className="admin-game__icon">{findGame(`/${game.game}`)?.icon}</span>
                            <div>
                                <span className="admin-lines__head"><strong>{game.name}</strong>{game.closed ? <Tag tone="red">Tạm đóng</Tag> : <Tag tone="green">Đang mở</Tag>}</span>
                                {game.closed && <>
                                    {game.closed.message && <span>{game.closed.message}</span>}
                                    <small>{game.closed.by?.username ?? 'Tài khoản đã xóa'}, {formatTime(game.closed.at)}</small>
                                </>}
                            </div>
                            <Button size="small" color={game.closed ? 'primary' : 'error'} onClick={() => setTarget(game)}>{game.closed ? 'Mở lại' : 'Tạm đóng'}</Button>
                        </li>
                    ))}
                </ul>
            </section>
            {target && <GameDialog game={target} onClose={() => setTarget(null)} onSubmit={act((body) => (target.closed ? adminApi.openGame : adminApi.closeGame)(target.game, body))} />}
        </div>
    )
}
