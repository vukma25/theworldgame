import { useSelector } from 'react-redux'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@mui/material'
import { saveReturnTo } from '../../features/auth/returnTo'

/** Nút tìm trận. Chưa đăng nhập thì đưa đi đăng nhập rồi quay lại đúng trang này. */
export default function PlayOnline({ online, pool }) {
    const navigate = useNavigate()
    const location = useLocation()
    const user = useSelector((state) => state.auth.user)
    const { find, isBusy, isConnected } = online
    const onClick = () => {
        if (user) return find(pool)
        saveReturnTo(location)
        navigate('/login')
    }
    return (
        <Button variant="contained" size="large" disabled={Boolean(user) && (isBusy || !isConnected)} onClick={onClick}>
            {(!user && 'Đăng nhập để chơi trực tuyến') || (isConnected ? 'Chơi trực tuyến' : 'Đang kết nối…')}
        </Button>
    )
}
