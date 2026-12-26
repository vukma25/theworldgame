
class SocketService {
    constructor() {
        this.io = null;
    }

    setIO(io) {
        this.io = io;
    }

    emitToRoom(room, event, data) {
        if (this.io) {
            this.io.to(room).emit(event, data);
        }
    }

    emitToUser(userId, event, data) {
        if (this.io) {
            this.io.to(userId).emit(event, data);
        }
    }

    /** Cho mọi thiết bị đang mở của người dùng vào phòng */
    joinRoom(userId, room) {
        if (this.io) this.io.in(String(userId)).socketsJoin(String(room));
    }

    leaveRoom(userId, room) {
        if (this.io) this.io.in(String(userId)).socketsLeave(String(room));
    }

    /** Người dùng còn thiết bị nào đang kết nối không */
    async isConnected(userId) {
        return Boolean(this.io && (await this.io.in(String(userId)).fetchSockets()).length);
    }

    /** Báo lý do rồi ngắt mọi socket trong phòng */
    disconnectRoom(room, event, data) {
        if (this.io) {
            this.io.to(room).emit(event, data);
            this.io.in(room).disconnectSockets(true);
        }
    }

    /** Số người đang kết nối với server này, mở nhiều tab vẫn tính một */
    countOnline() {
        return this.io ? new Set([...this.io.sockets.sockets.values()].map(({ user }) => String(user._id))).size : 0;
    }

    emitToAll(event, data) {
        if (this.io) {
            this.io.emit(event, data);
        }
    }
}

const Socs = new SocketService();
export default Socs;