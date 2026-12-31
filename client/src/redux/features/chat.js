import { createAsyncThunk, createSelector, createSlice } from "@reduxjs/toolkit"
import api from "../../lib/api"
import { errorMessage } from "../../features/auth/authApi"
import { sessionChanged } from "./auth"

/**
 * rooms giữ tin của từng cuộc trò chuyện đã mở, nên quay lại là thấy ngay rồi mới làm mới ngầm.
 * pending là tin đang gửi hoặc gửi lỗi, tách khỏi tin thật đã có trên server.
 */
const initialState = {
    conversations: [],
    listStatus: "idle",
    selectedId: null,
    rooms: {},
    pending: []
}

const request = (type, call) => createAsyncThunk(type, async (arg, thunk) => {
    try {
        return await call(arg, thunk)
    } catch (error) {
        return thunk.rejectWithValue(errorMessage(error))
    }
})
const post = (url, body, config) => api.post(url, body ?? {}, config).then(({ data }) => data)

export const loadConversations = request("chat/loadConversations", () => (
    api.get("/conversation/list").then(({ data }) => data.conversations)
))

export const loadLatest = request("chat/loadLatest", (id) => (
    api.get(`/message/list/${id}`).then(({ data }) => data)
))

export const loadOlder = createAsyncThunk("chat/loadOlder", async (id, { getState, rejectWithValue }) => {
    const [oldest] = getState().chat.rooms[id].messages
    try {
        const { data } = await api.get(`/message/list/${id}`, { params: { before: oldest.sentAt, beforeId: oldest._id, limit: 50 } })
        return data
    } catch (error) {
        return rejectWithValue(errorMessage(error))
    }
}, {
    condition: (id, { getState }) => {
        const room = getState().chat.rooms[id]
        return Boolean(room?.hasMore && room.messages.length && !room.loadingOlder)
    }
})

export const markRead = request("chat/markRead", (id) => post("/message/read", { conversationId: id }))
export const editMessage = request("chat/edit", (body) => post("/message/edit", body))
export const deleteMessage = request("chat/delete", (body) => post("/message/delete", body))
export const setPinned = request("chat/setPinned", ({ pinned, ...body }) => post(pinned ? "/message/pin" : "/message/unpin", body))

export const openPrivateChat = request("chat/openPrivate", (userId) => post("/conversation/private", { userId }))
export const createGroup = request("chat/createGroup", (body) => post("/conversation/group", body))
export const renameGroup = request("chat/renameGroup", ({ id, name }) => post(`/conversation/group/${id}/name`, { name }))
export const addGroupMembers = request("chat/addMembers", ({ id, members }) => post(`/conversation/group/${id}/members`, { members }))
export const removeGroupMember = request("chat/removeMember", ({ id, userId }) => post(`/conversation/group/${id}/remove`, { userId }))
export const leaveGroup = request("chat/leaveGroup", (id) => post(`/conversation/group/${id}/leave`))
export const changeGroupAvatar = request("chat/changeGroupAvatar", ({ id, file }) => {
    const form = new FormData()
    form.append("avatar", file)
    return post(`/conversation/group/${id}/avatar`, form)
})

// File không đưa vào Redux được, giữ ở đây để còn gửi lại khi lỗi.
const files = new Map()

const deliver = createAsyncThunk("chat/deliver", async (item, { dispatch, rejectWithValue }) => {
    const { clientId, conversationId, content } = item
    const file = files.get(clientId)
    try {
        let data
        if (file) {
            const form = new FormData()
            form.append("clientId", clientId)
            form.append("file", file)
            data = await post(`/message/media/${conversationId}`, form, {
                onUploadProgress: ({ loaded, total }) => {
                    if (total) dispatch(progressChanged({ clientId, progress: Math.round((loaded / total) * 100) }))
                }
            })
        } else {
            data = await post("/message/send", { conversationId, content, clientId })
        }
        discardFile(item)
        return data.message
    } catch (error) {
        return rejectWithValue(errorMessage(error))
    }
})

function discardFile({ clientId, previewUrl }) {
    files.delete(clientId)
    // Chờ ảnh thật thay thế xong rồi mới bỏ ảnh tạm.
    if (previewUrl) setTimeout(() => URL.revokeObjectURL(previewUrl), 10000)
}

const newClientId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("")

const enqueue = (fields) => (dispatch) => {
    const item = { clientId: newClientId(), status: "sending", progress: 0, createdAt: new Date().toISOString(), ...fields }
    if (fields.file) {
        files.set(item.clientId, fields.file)
        item.previewUrl = URL.createObjectURL(fields.file)
        item.contentType = fields.file.type.startsWith("video/") ? "video" : "image"
        delete item.file
    }
    dispatch(queued(item))
    return dispatch(deliver(item))
}

export const sendText = (conversationId, content) => enqueue({ conversationId, content, contentType: "text" })
export const sendFile = (conversationId, file) => enqueue({ conversationId, file })
/** Dùng lại clientId cũ: nếu lần trước thật ra đã tới server thì không bị trùng tin. */
export const retry = (item) => (dispatch) => {
    dispatch(queued({ ...item, status: "sending", progress: 0, error: null }))
    return dispatch(deliver(item))
}
export const discard = (item) => (dispatch) => {
    discardFile(item)
    dispatch(dropped(item.clientId))
}

const sameId = (id) => (item) => item._id === id
const findMessage = (state, { conversationId, messageId }) => state.rooms[conversationId]?.messages.find(sameId(messageId))
const findConversation = (state, id) => state.conversations.find(sameId(id))
const isNewer = (a, b) => a.sentAt > b.sentAt || (a.sentAt === b.sentAt && a._id > b._id)

const putMessage = (state, message) => {
    state.pending = state.pending.filter(({ clientId }) => clientId !== message.clientId)
    const room = state.rooms[message.conversationId]
    if (room && !room.messages.some(sameId(message._id))) {
        // Gần như luôn nằm cuối; chỉ phải lùi khi hai tin tới ngược thứ tự.
        let index = room.messages.length
        while (index > 0 && isNewer(room.messages[index - 1], message)) index -= 1
        room.messages.splice(index, 0, message)
    }
    const conversation = findConversation(state, message.conversationId)
    if (conversation && (!conversation.lastMessage || isNewer(message, conversation.lastMessage))) {
        const { _id, content, contentType, sentAt, sender } = message
        conversation.lastMessage = { _id, content, contentType, sentAt, sender: sender?._id }
    }
}

const putConversation = (state, conversation) => {
    const index = state.conversations.findIndex(sameId(conversation._id))
    if (index < 0) state.conversations.push(conversation)
    else state.conversations[index] = conversation
}

const dropConversation = (state, id) => {
    state.conversations = state.conversations.filter(({ _id }) => _id !== id)
    state.pending = state.pending.filter(({ conversationId }) => conversationId !== id)
    delete state.rooms[id]
    if (state.selectedId === id) state.selectedId = null
}

const chatSlice = createSlice({
    name: "chat",
    initialState,
    reducers: {
        selectChat: (state, { payload }) => { state.selectedId = payload },
        queued: (state, { payload }) => {
            const index = state.pending.findIndex(({ clientId }) => clientId === payload.clientId)
            if (index < 0) state.pending.push(payload)
            else state.pending[index] = payload
        },
        progressChanged: (state, { payload }) => {
            const item = state.pending.find(({ clientId }) => clientId === payload.clientId)
            if (item) item.progress = payload.progress
        },
        dropped: (state, { payload }) => { state.pending = state.pending.filter(({ clientId }) => clientId !== payload) },

        // Sự kiện từ socket
        conversationAdded: (state, { payload }) => putConversation(state, payload),
        conversationUpdated: (state, { payload }) => {
            const conversation = findConversation(state, payload._id)
            if (conversation) Object.assign(conversation, payload)
        },
        conversationRemoved: (state, { payload }) => dropConversation(state, payload),
        messageReceived: (state, { payload: { message, isMine } }) => {
            const conversation = findConversation(state, message.conversationId)
            if (conversation && !isMine) conversation.unreadCount += 1
            putMessage(state, message)
        },
        messageEdited: (state, { payload }) => {
            const message = findMessage(state, payload)
            if (message) Object.assign(message, { content: payload.newContent, edited: true, preview: undefined })
            const conversation = findConversation(state, payload.conversationId)
            const pinned = conversation?.pinnedMessage.find(sameId(payload.messageId))
            if (pinned) pinned.content = payload.newContent
            if (conversation?.lastMessage?._id === payload.messageId) conversation.lastMessage.content = payload.newContent
        },
        previewAttached: (state, { payload }) => {
            const message = findMessage(state, payload)
            if (message) message.preview = payload.preview
        },
        messageDeleted: (state, { payload: { conversationId, deletedMessageId, lastMessage } }) => {
            const room = state.rooms[conversationId]
            if (room) room.messages = room.messages.filter(({ _id }) => _id !== deletedMessageId)
            const conversation = findConversation(state, conversationId)
            if (!conversation) return
            conversation.pinnedMessage = conversation.pinnedMessage.filter(({ _id }) => _id !== deletedMessageId)
            if (conversation.lastMessage?._id === deletedMessageId) conversation.lastMessage = lastMessage
        },
        pinChanged: (state, { payload: { conversationId, messageId, message } }) => {
            const conversation = findConversation(state, conversationId)
            if (conversation) {
                conversation.pinnedMessage = conversation.pinnedMessage.filter(({ _id }) => _id !== messageId)
                if (message) conversation.pinnedMessage.push(message)
            }
            const shown = findMessage(state, { conversationId, messageId })
            if (shown) shown.pinned = Boolean(message)
        },
        messagesRead: (state, { payload: { conversationId, userId, messageIds } }) => {
            const ids = new Set(messageIds)
            state.rooms[conversationId]?.messages.forEach((message) => {
                if (ids.has(message._id) && !message.readBy.includes(userId)) message.readBy.push(userId)
            })
        },
        unreadChanged: (state, { payload }) => {
            const conversation = findConversation(state, payload.conversationId)
            if (conversation) conversation.unreadCount = payload.unread
        }
    },
    extraReducers: (builder) => {
        builder
            // Đăng xuất: không để tin của người này lộ cho người đăng nhập sau.
            .addCase(sessionChanged, (state, { payload }) => (payload ? state : initialState))
            .addCase(loadConversations.pending, (state) => { if (state.listStatus !== "ready") state.listStatus = "loading" })
            .addCase(loadConversations.fulfilled, (state, { payload }) => {
                state.conversations = payload
                state.listStatus = "ready"
                if (!payload.some(sameId(state.selectedId))) state.selectedId = null
            })
            .addCase(loadConversations.rejected, (state) => { if (state.listStatus !== "ready") state.listStatus = "error" })
            .addCase(loadLatest.pending, (state, { meta }) => {
                state.rooms[meta.arg] ??= { messages: [], hasMore: false, loaded: false, loadingOlder: false }
                state.rooms[meta.arg].error = null
            })
            .addCase(loadLatest.fulfilled, (state, { meta, payload: { messages, hasMore } }) => {
                const room = state.rooms[meta.arg]
                if (!room) return
                const known = new Set(room.messages.map(({ _id }) => _id))
                // Trang mới nối được với tin đang có thì giữ phần cũ hơn đã tải; nếu hở một đoạn thì bỏ, kéo lên sẽ tải lại.
                const connected = messages.some(({ _id }) => known.has(_id))
                const older = connected ? room.messages.filter((message) => isNewer(messages[0], message)) : []
                const newest = messages.at(-1)
                const arrived = room.messages.filter((message) => !newest || isNewer(message, newest))
                Object.assign(room, { messages: [...older, ...messages, ...arrived], loaded: true })
                if (!connected) room.hasMore = hasMore
            })
            .addCase(loadLatest.rejected, (state, { meta, payload }) => {
                if (state.rooms[meta.arg]) state.rooms[meta.arg].error = payload
            })
            .addCase(loadOlder.pending, (state, { meta }) => { state.rooms[meta.arg].loadingOlder = true })
            .addCase(loadOlder.fulfilled, (state, { meta, payload: { messages, hasMore } }) => {
                const room = state.rooms[meta.arg]
                if (!room) return
                const known = new Set(room.messages.map(({ _id }) => _id))
                room.messages.unshift(...messages.filter(({ _id }) => !known.has(_id)))
                Object.assign(room, { hasMore, loadingOlder: false, error: null })
            })
            .addCase(loadOlder.rejected, (state, { meta, payload }) => {
                if (state.rooms[meta.arg]) Object.assign(state.rooms[meta.arg], { loadingOlder: false, error: payload })
            })
            .addCase(deliver.fulfilled, (state, { payload }) => putMessage(state, payload))
            .addCase(deliver.rejected, (state, { meta, payload }) => {
                const item = state.pending.find(({ clientId }) => clientId === meta.arg.clientId)
                if (item) Object.assign(item, { status: "failed", error: payload })
            })
            .addCase(openPrivateChat.fulfilled, (state, { payload }) => {
                putConversation(state, payload.conversation)
                state.selectedId = payload.conversation._id
            })
            .addCase(createGroup.fulfilled, (state, { payload }) => {
                putConversation(state, payload.conversation)
                state.selectedId = payload.conversation._id
            })
    }
})

export const {
    selectChat, queued, progressChanged, dropped, conversationAdded, conversationUpdated, conversationRemoved,
    messageReceived, messageEdited, previewAttached, messageDeleted, pinChanged, messagesRead, unreadChanged
} = chatSlice.actions

/** Tên, ảnh và người bên kia của một cuộc trò chuyện, nhìn từ phía `myId`. */
export const describeConversation = (conversation, myId) => {
    if (conversation.type !== "private") return { name: conversation.name ?? "Nhóm", avatar: conversation.avatar, otherId: null }
    const other = conversation.members.find(({ _id }) => _id !== myId)
    return { name: other?.username ?? "Người dùng đã xóa", avatar: other?.avatar, frame: other?.frame, otherId: other?._id ?? null }
}

const lastActivity = ({ lastMessage, createdAt }) => lastMessage?.sentAt ?? createdAt ?? ""
export const selectSortedConversations = createSelector(
    (state) => state.chat.conversations,
    (conversations) => [...conversations].sort((a, b) => lastActivity(b).localeCompare(lastActivity(a)))
)
export const selectCurrent = (state) => state.chat.conversations.find(sameId(state.chat.selectedId)) ?? null

export default chatSlice.reducer
