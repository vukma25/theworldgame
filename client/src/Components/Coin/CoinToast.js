import { useSelector } from 'react-redux'
import { Snackbar } from '@mui/material'
import { useEffect, useState } from 'react'
import Coin from './Coin'
import '../../assets/styles/Shop.css'

/** Hiện số xu vừa kiếm được sau mỗi ván. */
export default function CoinToast() {
    const gain = useSelector((state) => state.auth.gain)
    const [open, setOpen] = useState(false)
    useEffect(() => { if (gain) setOpen(true) }, [gain])

    if (!gain) return null
    return (
        <Snackbar
            key={gain.at} open={open} autoHideDuration={3500} anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
            onClose={(_, reason) => { if (reason !== 'clickaway') setOpen(false) }}
        >
            <div className="coin-toast" role="status"><Coin /><span><strong>+{gain.gained} xu</strong>{gain.isFull && <small>Hôm nay bạn đã kiếm đủ xu, mai chơi tiếp nhé</small>}</span></div>
        </Snackbar>
    )
}
