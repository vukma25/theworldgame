import { createContext, useContext } from 'react'

export const NoticeContext = createContext(() => { })
/** Hiện một thông báo lỗi ngắn trong trang chat. */
export const useNotice = () => useContext(NoticeContext)
