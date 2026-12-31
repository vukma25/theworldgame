import { Suspense, lazy, useEffect, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Outlet, ScrollRestoration, useLocation } from "react-router-dom"
import { CircularProgress } from '@mui/material'
import CoinToast from './Components/Coin/CoinToast'
import MatchBanner from './Components/Online/MatchBanner'
import Navbar from './Components/Navbar/Navbar'
import { bootstrapAuth } from './redux/features/auth';
import { loadConversations } from './redux/features/chat';
import { loadNotifications } from './redux/features/eventSocket';
import { connectSocket, disconnectSocket } from './redux/features/socket';
import { loadSite, rememberTheme } from './redux/features/site';
import { initSocket } from './socket';
import GameGate from './Components/SiteNotice/GameGate'
import SiteNotice from './Components/SiteNotice/SiteNotice'
import { findGame, pageOf } from './Components/Navbar/Static/Links'
import { Fall, Garland, useFestival } from './festival/Festival'
import { usePageSeo } from './seo/useSeo'
import { LinkGuardProvider } from './Components/LinkGuard/LinkGuard'

const GameGuide = lazy(() => import('./Components/GameGuide/GameGuide'))

export default function AppContent() {
    const userId = useSelector((state) => state.auth.user?._id)
    const dispatch = useDispatch()
    const { pathname } = useLocation()
    usePageSeo(pathname)
    // Đang mở một cuộc trò chuyện trên điện thoại: khung chat đã có nút quay lại riêng nên ẩn thanh trên để nhường chỗ
    const inChatRoom = useSelector((state) => Boolean(state.chat.selectedId)) && pageOf(pathname) === '/chat'

    const game = findGame(pageOf(pathname))
    const festival = useFestival()
    const { theme, loaded } = useSelector((state) => state.site)
    // Trang chơi, chat và quản trị chỉ đổi màu, không treo thêm gì để khỏi vướng mắt
    const isFestive = Boolean(festival) && !game && !['/chat', '/admin'].includes(pageOf(pathname))
    const [noticeHeight, setNoticeHeight] = useState(0)

    // Khách không có socket nên tải lại mỗi khi quay về tab này
    useEffect(() => {
        const load = () => { if (!document.hidden) dispatch(loadSite()) }
        load()
        document.addEventListener('visibilitychange', load)
        return () => document.removeEventListener('visibilitychange', load)
    }, [dispatch])

    useEffect(() => { if (loaded) rememberTheme(theme) }, [loaded, theme])

    // Khôi phục phiên từ cookie mỗi khi mở trang
    useEffect(() => {
        dispatch(bootstrapAuth())
    }, [dispatch])

    useEffect(() => {
        if (!userId) return

        dispatch(connectSocket())
        initSocket()
        // Để thanh trên hiện được tin nhắn và thông báo chưa đọc
        dispatch(loadConversations())
        dispatch(loadNotifications(userId))
        return () => { dispatch(disconnectSocket()) }
    }, [userId, dispatch])

    return (
        <LinkGuardProvider>
            <div className={`app-shell${inChatRoom ? ' app-shell--room' : ''}${isFestive ? ' app-shell--festive' : ''}`} style={noticeHeight ? { '--view-h': `calc(100dvh - var(--bar-h) - ${noticeHeight}px)` } : undefined}>
                <Navbar>{isFestive && <Garland />}</Navbar>
                {!inChatRoom && <SiteNotice onResize={setNoticeHeight} />}
                <Suspense fallback={<div className="app-center"><CircularProgress aria-label="Đang tải" /></div>}>
                    {game ? <GameGate key={game.path} game={game}><Outlet /></GameGate> : <Outlet />}
                </Suspense>
                {game && <Suspense fallback={null}><GameGuide path={game.path} /></Suspense>}
            </div>
            <MatchBanner />
            <CoinToast />
            {isFestive && <Fall />}
            {/* Sang trang mới thì bắt đầu từ đầu trang, quay lại thì về đúng chỗ đang xem */}
            <ScrollRestoration getKey={({ key, pathname }) => (key === "default" ? pathname : key)} />
        </LinkGuardProvider>
    )
}