import { createContext, useCallback, useContext, useRef, useState } from 'react'
import {
    Alert, Box, Button, Checkbox, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel
} from '@mui/material'
import { OpenInNew } from '@mui/icons-material'
import api from '../../lib/api'

const STORAGE_KEY = 'trustedLinkHosts'
const REL = 'noopener noreferrer nofollow ugc'

const trustedHosts = () => {
    try {
        const hosts = JSON.parse(localStorage.getItem(STORAGE_KEY))
        return Array.isArray(hosts) ? hosts : []
    } catch {
        return []
    }
}

const VERDICT = {
    ok: { severity: 'info', text: 'Chưa thấy dấu hiệu đáng ngờ. Dù vậy, đừng nhập mật khẩu nếu bạn không chắc đây là trang thật.' },
    caution: { severity: 'warning', text: 'Hãy cẩn thận với liên kết này:' },
    danger: { severity: 'error', text: 'Liên kết này rất đáng ngờ, không nên mở:' },
    failed: { severity: 'warning', text: 'Không kiểm tra được liên kết này lúc này. Chỉ mở nếu bạn tin người gửi.' }
}

const LinkGuardContext = createContext(() => { })

/** Mọi liên kết do người dùng đăng đều đi qua hộp thoại này trước khi mở. */
export function LinkGuardProvider({ children }) {
    const [target, setTarget] = useState(null)
    const [result, setResult] = useState(null)
    const [open, setOpen] = useState(false)
    const [trust, setTrust] = useState(false)
    const latest = useRef(null)

    const guard = useCallback((href) => {
        const { host } = new URL(href)
        if (trustedHosts().includes(host)) {
            window.open(href, '_blank', 'noopener,noreferrer')
            return
        }
        latest.current = href
        setTarget(href)
        setResult(null)
        setTrust(false)
        setOpen(true)
        api.post('/link/check', { url: href }, { timeout: 10000 })
            .then(({ data }) => data, () => ({ level: 'failed', reasons: [] }))
            // Bỏ kết quả đến muộn nếu người dùng đã chuyển sang liên kết khác.
            .then((data) => { if (latest.current === href) setResult(data) })
    }, [])

    const close = () => setOpen(false)
    function follow() {
        if (trust) localStorage.setItem(STORAGE_KEY, JSON.stringify([...trustedHosts(), new URL(target).host].slice(-200)))
        close()
    }

    const verdict = result && VERDICT[result.level]
    const destination = result?.destination ?? target
    const isDanger = result?.level === 'danger'

    return (
        <LinkGuardContext.Provider value={guard}>
            {children}
            <Dialog open={open} onClose={close} maxWidth="xs" fullWidth aria-labelledby="link-guard-title" sx={{ zIndex: 1500 }}>
                {target && <>
                    <DialogTitle id="link-guard-title" sx={{ fontSize: 18, pb: 1 }}>Bạn sắp rời khỏi trang này</DialogTitle>
                    <DialogContent sx={{ fontSize: 'var(--fs-base)' }}>
                        <Box sx={{ fontSize: 20, fontWeight: 700, overflowWrap: 'anywhere' }}>{new URL(destination).host}</Box>
                        <Box sx={{
                            mt: 1, p: 1.5, maxHeight: 120, overflowY: 'auto', borderRadius: 1, bgcolor: 'var(--ink-100)',
                            fontFamily: 'monospace', fontSize: 'var(--fs-sm)', overflowWrap: 'anywhere'
                        }}>
                            {target}
                            {result?.destination && <Box sx={{ mt: 1 }}>→ {result.destination}</Box>}
                        </Box>
                        <Box sx={{ mt: 2, minHeight: 72 }} aria-live="polite">
                            {!result && <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                <CircularProgress size={18} /> Đang kiểm tra liên kết…
                            </Box>}
                            {verdict && <Alert severity={verdict.severity} sx={{ fontSize: 'var(--fs-sm)' }}>
                                {verdict.text}
                                {result.reasons.length > 0 && <Box component="ul" sx={{ m: 0, mt: .5, pl: 2.5 }}>
                                    {result.reasons.map((reason) => <li key={reason}>{reason}</li>)}
                                </Box>}
                            </Alert>}
                            {result?.level === 'ok' && <FormControlLabel
                                control={<Checkbox size="small" checked={trust} onChange={(e) => setTrust(e.target.checked)} />}
                                label={`Không hỏi lại với ${new URL(target).host}`}
                                sx={{ mt: .5, '& .MuiFormControlLabel-label': { fontSize: 'var(--fs-sm)' } }}
                            />}
                        </Box>
                    </DialogContent>
                    <DialogActions sx={{ p: 2 }}>
                        <Button onClick={close} variant={isDanger ? 'contained' : 'text'} sx={{ fontSize: 'var(--fs-sm)' }}>Quay lại</Button>
                        <Button
                            component="a" href={destination} target="_blank" rel={REL} onClick={follow}
                            disabled={!result} endIcon={<OpenInNew />} sx={{ fontSize: 'var(--fs-sm)' }}
                            variant={isDanger ? 'text' : 'contained'} color={isDanger ? 'error' : 'primary'}
                        >
                            {isDanger ? 'Vẫn mở' : 'Mở liên kết'}
                        </Button>
                    </DialogActions>
                </>}
            </Dialog>
        </LinkGuardContext.Provider>
    )
}

/** Vẫn là thẻ <a> thật để xem được địa chỉ, nhưng bấm chuột trái, chuột giữa hay Ctrl+bấm đều phải qua kiểm tra. */
export function GuardedLink({ href, children, sx, ...props }) {
    const guard = useContext(LinkGuardContext)

    function intercept(event) {
        if (event.type === 'auxclick' && event.button !== 1) return
        event.preventDefault()
        event.stopPropagation()
        guard(href)
    }

    return (
        <Box component="a" href={href} target="_blank" rel={REL} onClick={intercept} onAuxClick={intercept} sx={sx} {...props}>
            {children}
        </Box>
    )
}
