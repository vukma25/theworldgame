import { Server } from 'socket.io'
import http from 'http'
import express from 'express'
import env from '../config/env.js'
import { socketMiddleware } from '../middleware/socket.js'
import Conversation from '../models/conversation.js'
import { attachMatchmaking } from '../modules/matchmaking/index.js'
import { attachMatch } from '../modules/match/index.js'
import { attachArena } from '../modules/tank/index.js'

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: env.clientOrigin,
        methods: ['GET', 'POST'],
        credentials: true
    }
});

/** Số thiết bị đang kết nối của từng người: đóng một tab không có nghĩa là đã offline. */
const onlineUsers = new Map()

io.use(socketMiddleware);

io.on('connection', async (socket) => {
    const userId = socket.user._id.toString();

    socket.join(userId)
    // Phòng theo phiên, để ngắt đúng thiết bị khi phiên bị hủy
    socket.join(`session:${socket.sessionId}`)

    const devices = (onlineUsers.get(userId) ?? 0) + 1
    onlineUsers.set(userId, devices)
    socket.emit('user:online', [...onlineUsers.keys()])
    // Chỉ báo thay đổi, không gửi lại cả danh sách cho mọi người
    if (devices === 1) socket.broadcast.emit('user:status', { userId, online: true })

    socket.on('disconnect', () => {
        const left = onlineUsers.get(userId) - 1
        if (left > 0) return onlineUsers.set(userId, left)
        onlineUsers.delete(userId)
        socket.broadcast.emit('user:status', { userId, online: false })
    });

    attachMatchmaking(io, socket)
    attachMatch(socket)
    attachArena(socket)

    try {
        const conversations = await Conversation.find({ members: socket.user._id }).select('_id').lean();
        socket.join(conversations.map(({ _id }) => _id.toString()))
        // Client chờ tín hiệu này mới tải tin, để không sót tin đến giữa hai bước.
        socket.emit('chat:ready')
    } catch (error) {
        console.error('Không vào được các phòng chat:', error.message)
    }
});

export { io, app, server };