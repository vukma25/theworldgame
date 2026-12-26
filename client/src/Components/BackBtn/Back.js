import { useNavigate } from 'react-router'
import { IconButton } from '@mui/material'
import { ArrowBack } from '@mui/icons-material'

/** Nút thoát của mọi trang: về trang trước đó, hoặc về trang chủ nếu mở thẳng từ đường dẫn. */
export default function BackBtn() {
    const navigate = useNavigate()

    function prev() {
        if (window.history.state?.idx > 0) navigate(-1)
        else navigate('/', { replace: true })
    }

    return <IconButton className="navbar__back" onClick={prev} aria-label="Quay lại" title="Quay lại"><ArrowBack /></IconButton>
}
