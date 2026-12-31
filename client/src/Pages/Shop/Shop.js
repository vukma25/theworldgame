import { useCallback, useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Alert, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress } from '@mui/material'
import BadgeAvatar from '../../Components/BadgeAvatar/BadgeAvatar'
import Coin, { formatCoins } from '../../Components/Coin/Coin'
import { errorMessage } from '../../features/auth/authApi'
import api from '../../lib/api'
import { walletChanged } from '../../redux/features/auth'
import '../../assets/styles/Shop.css'

const AVATAR = { width: 104, height: 104, fontSize: 36 }

function FrameCard({ item, user, isBusy, onBuy, onWear }) {
    const isOwned = user.frames.includes(item.id)
    const isWorn = user.frame === item.id
    const missing = item.price - user.coins
    return (
        <li className={`shop-item shop-item--${item.id}${isWorn ? ' shop-item--worn' : ''}`}>
            <div className="shop-item__stage"><BadgeAvatar username={user.username} src={user.avatar} frame={item.id} sx={AVATAR} /></div>
            <div className="shop-item__body">
                <h3>{item.name}</h3>
                <p>{item.note}</p>
                <div className="shop-item__foot">
                    {isOwned
                        ? <span className="shop-item__owned">{isWorn ? 'Đang đeo' : 'Đã mua'}</span>
                        : <span className="shop-price"><Coin />{formatCoins(item.price)}</span>}
                    {isOwned && <Button variant={isWorn ? 'outlined' : 'contained'} disabled={isBusy} onClick={() => onWear(isWorn ? null : item.id)}>{isWorn ? 'Tháo ra' : 'Đeo'}</Button>}
                    {!isOwned && <Button variant="contained" disabled={isBusy || missing > 0} onClick={() => onBuy(item)}>{missing > 0 ? `Thiếu ${formatCoins(missing)} xu` : 'Mua'}</Button>}
                </div>
            </div>
        </li>
    )
}

export default function Shop() {
    const user = useSelector((state) => state.auth.user)
    const dispatch = useDispatch()
    const [shop, setShop] = useState(null)
    const [error, setError] = useState('')
    const [target, setTarget] = useState(null)
    const [isBusy, setIsBusy] = useState(false)

    const load = useCallback(() => {
        setError('')
        api.get('/shop').then(({ data }) => {
            dispatch(walletChanged(data.wallet))
            setShop(data)
        }, (failure) => setError(errorMessage(failure)))
    }, [dispatch])
    useEffect(() => { load() }, [load])

    const act = async (path, id) => {
        setIsBusy(true)
        setError('')
        try {
            dispatch(walletChanged((await api.post(`/shop/frames/${path}`, { id })).data))
            return true
        } catch (failure) {
            setError(errorMessage(failure))
            return false
        } finally {
            setIsBusy(false)
        }
    }
    const buy = async () => {
        // Mua xong đeo luôn, khỏi phải tìm lại
        if (await act('buy', target.id)) await act('wear', target.id)
        setTarget(null)
    }

    if (!shop) return <main className="app-page shop-loading">{error ? <Alert severity="error" action={<Button onClick={load}>Thử lại</Button>}>{error}</Alert> : <CircularProgress aria-label="Đang tải" />}</main>

    const { items, rewards, dailyLimit } = shop
    return (
        <main className="app-page shop">
            <section className="app-card shop-wallet">
                <div className="shop-wallet__balance"><Coin /><div><strong>{formatCoins(user.coins)}</strong><span>xu của bạn</span></div></div>
                <div className="shop-wallet__earn">
                    <p>Thắng một ván được <b>{rewards.win} xu</b>, hòa <b>{rewards.draw} xu</b>, thua <b>{rewards.lose} xu</b>. Ván chơi với máy, chơi hai người trên một máy và ván bỏ dở không có xu.</p>
                    <LinearProgress variant="determinate" value={Math.min(user.earnedToday / dailyLimit, 1) * 100} aria-label="Xu kiếm được hôm nay" sx={{ height: 8, borderRadius: 4 }} />
                    <small>Hôm nay đã kiếm {user.earnedToday}/{dailyLimit} xu</small>
                </div>
            </section>

            {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}
            <h2 className="shop__title">Khung ảnh đại diện</h2>
            <ul className="shop-items">
                {items.map((item) => <FrameCard key={item.id} item={item} user={user} isBusy={isBusy} onBuy={setTarget} onWear={(id) => act('wear', id)} />)}
            </ul>

            {target && <Dialog open onClose={isBusy ? undefined : () => setTarget(null)} maxWidth="xs" fullWidth>
                <DialogTitle>Mua khung {target.name}?</DialogTitle>
                <DialogContent>
                    <div className="shop-item__stage shop-item__stage--dialog"><BadgeAvatar username={user.username} src={user.avatar} frame={target.id} sx={AVATAR} /></div>
                    <p>Giá {formatCoins(target.price)} xu, mua xong bạn còn {formatCoins(user.coins - target.price)} xu.</p>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setTarget(null)} disabled={isBusy}>Để sau</Button>
                    <Button variant="contained" onClick={buy} disabled={isBusy}>Mua và đeo</Button>
                </DialogActions>
            </Dialog>}
        </main>
    )
}
