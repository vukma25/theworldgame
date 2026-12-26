import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { Button, CircularProgress, Dialog, DialogContent, DialogTitle } from '@mui/material'
import { ShieldOutlined } from '@mui/icons-material'
import CodeForm from '../../features/auth/components/CodeForm'
import { errorCode, errorMessage } from '../../features/auth/authApi'
import NotFoundPage from '../NotFound/NotFound'
import { adminApi } from './adminApi'
import { isStaff } from './labels'

const AdminContext = createContext(null)
/** { me, call, lock }. `call` chạy một API, hết 30 phút thì hỏi mã rồi tự chạy tiếp. */
export const useAdmin = () => useContext(AdminContext)

const TOTP = { stage: 'totp' }

function Gate({ children }) {
    const [me, setMe] = useState(null)
    const [error, setError] = useState('')
    const [isOpen, setIsOpen] = useState(false)
    // Thao tác đang chờ nhập lại mã
    const [pending, setPending] = useState([])

    const load = useCallback(async () => {
        setError('')
        try {
            const next = await adminApi.me()
            setMe(next)
            setIsOpen(next.unlockedFor > 0)
        } catch (failure) {
            setError(errorMessage(failure))
        }
    }, [])
    useEffect(() => { load() }, [load])

    const call = useCallback(async (request) => {
        try {
            return await request()
        } catch (failure) {
            if (errorCode(failure) !== 'ADMIN_LOCKED') throw failure
            const isConfirmed = await new Promise((resolve) => setPending((list) => [...list, resolve]))
            if (!isConfirmed) throw failure
            return request()
        }
    }, [])
    const settle = (isConfirmed) => {
        pending.forEach((resolve) => resolve(isConfirmed))
        setPending([])
    }
    const lock = useCallback(async () => {
        await adminApi.lock()
        setIsOpen(false)
    }, [])

    if (error) return (
        <main className="app-center"><p role="alert">{error}</p><Button variant="outlined" onClick={load}>Thử lại</Button></main>
    )
    if (!me) return <div className="app-center"><CircularProgress aria-label="Đang tải" /></div>
    if (!me.totpEnabled) return (
        <main className="app-center">
            <ShieldOutlined sx={{ fontSize: 56, color: 'var(--secondary-light)' }} />
            <h2 style={{ fontSize: 'var(--fs-2xl)' }}>Cần bật xác thực hai lớp</h2>
            <p style={{ maxWidth: '42rem', color: 'var(--ink-500)' }}>Trang quản trị chỉ mở cho tài khoản đã bật TOTP. Bật xong hãy quay lại đây.</p>
            <Button variant="contained" size="large" component={Link} to="/settings">Mở Cài đặt</Button>
        </main>
    )
    if (!isOpen) return (
        <main className="app-center">
            <section className="app-card admin-unlock">
                <ShieldOutlined sx={{ fontSize: 40, color: 'var(--brand-secondary)' }} />
                <h2>Mở trang quản trị</h2>
                <CodeForm flow={TOTP} submitLabel="Mở khóa" onSubmit={async (code) => {
                    await adminApi.unlock(code)
                    setIsOpen(true)
                }} />
            </section>
        </main>
    )

    return (
        <AdminContext.Provider value={{ me, call, lock }}>
            {children}
            {pending.length > 0 && (
                <Dialog open onClose={() => settle(false)} maxWidth="xs" fullWidth>
                    <DialogTitle>Nhập lại mã để tiếp tục</DialogTitle>
                    <DialogContent>
                        <CodeForm flow={TOTP} onCancel={() => settle(false)} onSubmit={async (code) => {
                            await adminApi.unlock(code)
                            settle(true)
                        }} />
                    </DialogContent>
                </Dialog>
            )}
        </AdminContext.Provider>
    )
}

/** Người không có quyền thấy trang 404. Chỉ là hiển thị, quyền thật do server kiểm tra ở từng API. */
export default function AdminGate({ children }) {
    const { status, user } = useSelector((state) => state.auth)
    if (status === 'loading') return <div className="app-center"><CircularProgress aria-label="Đang tải" /></div>
    if (!isStaff(user)) return <NotFoundPage />
    return <Gate key={`${user._id}:${user.role}`}>{children}</Gate>
}
