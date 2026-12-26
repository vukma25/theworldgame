import { useSelector } from 'react-redux'

export const useUnreadNotifications = () => useSelector(({ event }) => event.notifications.filter(({ reveal }) => reveal.unread).length)
