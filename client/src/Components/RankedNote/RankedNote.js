import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { Typography } from '@mui/material'

/** Dòng cuối của hộp thoại hết ván: kỷ lục của người đăng nhập, hoặc lời mời đăng nhập cho khách. */
export default function RankedNote({ result, best }) {
    const signedIn = useSelector((state) => Boolean(state.auth.user))
    const isNewRecord = result?.isRecord && result.status === 'win'

    let content = null
    if (isNewRecord) content = `Kỷ lục mới! Bạn đang hạng ${result.rank}`
    else if (result?.rank) content = `Kỷ lục của bạn: ${best}, hạng ${result.rank}`
    else if (!signedIn) content = <><Link to="/login">Đăng nhập</Link> để ván sau được ghi vào bảng xếp hạng</>
    if (!content) return null

    return <Typography sx={{ fontSize: 'var(--fs-base)', textAlign: 'center', my: 1, color: 'var(--ink-500)', '& a': { color: 'var(--brand-secondary)' } }}>{content}</Typography>
}
