import { useSelector } from 'react-redux'

/** Số cuộc trò chuyện có tin chưa đọc. */
export const useUnreadChats = () => useSelector(({ chat }) => chat.conversations.filter(({ unreadCount }) => unreadCount > 0).length)
