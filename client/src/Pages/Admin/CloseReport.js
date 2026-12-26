import { useState } from 'react'
import { Alert, Button, Checkbox, FormControlLabel, TextField } from '@mui/material'
import Choice from '../../Components/Choice/Choice'
import { errorMessage } from '../../features/auth/authApi'
import { FOREVER, HOURS } from './ActionDialog'
import { ACTIONS, OUTCOMES, REMOVALS } from './labels'

const NONE = 'none'

/** Kết luận một vụ: gỡ nội dung và xử phạt trong cùng một lần. */
export default function CloseReport({ actions, removable, onSubmit }) {
    const [outcome, setOutcome] = useState(null)
    const [remove, setRemove] = useState([])
    const [penalty, setPenalty] = useState(NONE)
    const [hours, setHours] = useState(24)
    const [reason, setReason] = useState('')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const isViolation = outcome === 'violation'
    const isReady = outcome && reason.trim().length >= 5 && (!isViolation || remove.length > 0 || penalty !== NONE)

    const pickPenalty = (next) => {
        setPenalty(next)
        setHours(next === 'ban' ? 72 : 24)
    }
    const toggle = (part) => setRemove((list) => (list.includes(part) ? list.filter((item) => item !== part) : [...list, part]))

    async function submit(event) {
        event.preventDefault()
        setBusy(true)
        setError('')
        try {
            await onSubmit({
                outcome,
                reason: reason.trim(),
                ...(isViolation && {
                    remove,
                    sanction: penalty === NONE ? null : { type: penalty, ...(HOURS[penalty] && { hours: hours === FOREVER ? null : hours }) },
                }),
            })
        } catch (failure) {
            setError(errorMessage(failure))
            setBusy(false)
        }
    }

    return (
        <form className="app-card admin-card" onSubmit={submit}>
            <h3>Kết luận</h3>
            <Choice label="Nội dung này" value={outcome} onChange={setOutcome} options={[['violation', OUTCOMES.violation], ['dismissed', OUTCOMES.dismissed]]} />
            {isViolation && removable.length > 0 && (
                <fieldset className="admin-checks">
                    <legend>Gỡ nội dung</legend>
                    {removable.map((part) => (
                        <FormControlLabel key={part} label={REMOVALS[part]} control={<Checkbox size="small" checked={remove.includes(part)} onChange={() => toggle(part)} />} />
                    ))}
                </fieldset>
            )}
            {isViolation && <Choice
                label="Xử phạt" value={penalty} onChange={pickPenalty} columns={2}
                options={[[NONE, 'Không phạt'], ...['warn', 'mute', 'ban'].filter((name) => actions.includes(name)).map((name) => [name, ACTIONS[name]])]}
            />}
            {isViolation && HOURS[penalty] && <Choice
                label="Thời hạn" value={hours} onChange={setHours} columns={3}
                options={[...HOURS[penalty], ...(penalty === 'ban' && actions.includes('ban_forever') ? [[FOREVER, 'Vĩnh viễn']] : [])]}
            />}
            {outcome && <TextField
                label="Lý do" multiline minRows={3} required value={reason} onChange={(event) => setReason(event.target.value)}
                slotProps={{ htmlInput: { maxLength: 500 } }}
                helperText={isViolation ? 'Ít nhất 5 ký tự. Người vi phạm sẽ đọc được, đừng nêu tên người báo cáo.' : 'Ít nhất 5 ký tự, chỉ lưu nội bộ.'}
            />}
            {error && <Alert severity="error">{error}</Alert>}
            <Button type="submit" variant="contained" color={isViolation ? 'error' : 'primary'} disabled={busy || !isReady}>Đóng báo cáo</Button>
        </form>
    )
}
