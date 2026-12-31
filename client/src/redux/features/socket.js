import { createSlice } from "@reduxjs/toolkit";
import { io } from 'socket.io-client'
import { getAccessToken } from '../../features/auth/session'
import { SERVER_URL } from '../../lib/serverUrl'


const initialState = {
    socket: null,
}

const socketSlice = createSlice({
    name: "socket",
    initialState,
    reducers: {
        connectSocket: (state) => {
            if (state.socket) return
            const socket = io(SERVER_URL, {
                // Gọi lại ở mỗi lần kết nối để luôn dùng token mới nhất
                auth: (send) => send({ accessToken: getAccessToken() }),
                withCredentials: true
            });

            state.socket = socket
        },
        clearSocket: (state) => {
            state.socket = null
        }
    }
})

export const { connectSocket } = socketSlice.actions
const { clearSocket } = socketSlice.actions

// Ngắt ngoài reducer: sự kiện 'disconnect' gọi dispatch ngay lập tức, mà Redux cấm dispatch khi reducer đang chạy
export const disconnectSocket = () => (dispatch, getState) => {
    const { socket } = getState().socket
    if (!socket) return
    dispatch(clearSocket())
    socket.disconnect()
}

export default socketSlice.reducer