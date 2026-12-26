import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Badge, Tab, Tabs } from '@mui/material'
import { NotificationsNone } from '@mui/icons-material'
import { loadNotifications } from '../../redux/features/eventSocket'
import TabContent from './TabContent'

const TABS = [['friend', 'Lời mời kết bạn'], ['friend:response', 'Phản hồi'], ['system', 'Hệ thống']]

export default function Notification() {
    const notifications = useSelector((state) => state.event.notifications)
    const userId = useSelector((state) => state.auth.user._id)
    const dispatch = useDispatch()
    const [tab, setTab] = useState(0)

    useEffect(() => {
        dispatch(loadNotifications(userId))
    }, [userId, dispatch])

    if (notifications.length === 0) return (
        <main className="app-center">
            <NotificationsNone sx={{ fontSize: 56, color: 'var(--secondary-light)' }} />
            <p>Bạn chưa có thông báo nào</p>
        </main>
    )

    const ofType = (type) => notifications.filter(({ reveal }) => reveal.type === type)

    return (
        <main className="app-page app-page--narrow">
            <div className="app-card" style={{ overflow: 'hidden' }}>
                <Tabs variant="fullWidth" value={tab} onChange={(event, value) => setTab(value)} sx={{ borderBottom: '1px solid var(--ink-200)' }}>
                    {TABS.map(([type, label]) => (
                        <Tab key={type} label={
                            <Badge color="error" variant="dot" invisible={!ofType(type).some(({ reveal }) => reveal.unread)} sx={{ px: 1 }}>{label}</Badge>
                        } />
                    ))}
                </Tabs>
                <TabContent content={ofType(TABS[tab][0])} tab={tab} />
            </div>
        </main>
    )
}
