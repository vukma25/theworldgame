import { store } from '../redux/app/store'
import { loadNotifications, setUsersOnline, setUserStatus, setNotifications } from '../redux/features/eventSocket';
import {
    conversationAdded, conversationRemoved, conversationUpdated, loadConversations, loadLatest, messageDeleted, messageEdited,
    messageReceived, messagesRead, pinChanged, previewAttached, unreadChanged
} from '../redux/features/chat'
import { fetchUser, updateAvatar, updateFriendList, updateFriendRequest_auth, walletChanged } from '../redux/features/auth';
import { setAvatar, updateFriendRequest } from '../redux/features/profile'
import { matchStateLost, matchStateReceived } from '../redux/features/matchmaking';
import { gameClosed, gameReceived } from '../redux/features/onlineGame';
import { loadSite, siteReceived } from '../redux/features/site';
import { refreshSession } from '../features/auth/session';

/** Bỏ lời mời của mình khỏi hồ sơ đang xem, nếu đúng là hồ sơ của người đó. */
const dropMyRequest = (ownerId, myId) => {
    const { user_information: viewed } = store.getState().profile
    if (viewed?._id !== ownerId) return
    store.dispatch(updateFriendRequest((viewed.friendRequests ?? []).filter(({ from }) => from !== myId)))
}

export const initSocket = () => {
    const { socket } = store.getState().socket;

    socket.on("connect", () => {
        retried = false
        // Bù thông báo đã lỡ trong lúc mất mạng
        store.dispatch(loadSite())
    })
    socket.on("wallet:changed", (data) => { store.dispatch(walletChanged(data)) })
    socket.on("site:changed", (data) => { store.dispatch(siteReceived(data)) })

    // Token hết hạn hoặc phiên bị thu hồi: hỏi lại server, còn phiên thì kết nối lại đúng một lần
    let retried = false
    const reconnect = async () => {
        if (retried) return
        retried = true
        const user = await refreshSession().catch(() => null)
        if (user && store.getState().socket.socket === socket) socket.connect()
    }
    socket.on("connect_error", (error) => { if (error.data?.code) reconnect() })
    socket.on("disconnect", (reason) => { if (reason === "io server disconnect") reconnect() })

    socket.on("user:online", (data) => {
        store.dispatch(setUsersOnline(data))
    })
    socket.on("user:status", (data) => {
        store.dispatch(setUserStatus(data))
    })


    // tính năng kết bạn và thông báo
    socket.on("notification:new:friend:request", (data) => {
        const { user: { friendRequests } } = store.getState().auth
        const currentNotifications = store.getState().event.notifications;
        const newNotification = {
            title: "Lời mời kết bạn",
            content: `${data.username} muốn kết bạn với bạn`,
            reveal: data
        };
        const updatedNotifications = [newNotification, ...currentNotifications];
        store.dispatch(setNotifications(updatedNotifications))
        store.dispatch(updateFriendRequest_auth(
            [...friendRequests.map((e) => ({ ...e })), { from: data.user, status: "pending" }]
        ))
    });

    socket.on("notification:new:friend:response", (data) => {
        const { user: { friends, _id } } = store.getState().auth
        const currentNotifications = store.getState().event.notifications;
        const newNotification = {
            title: "Phản hồi lời mời kết bạn",
            content: data.content,
            reveal: data
        };
        const updatedNotifications = [newNotification, ...currentNotifications];
        store.dispatch(setNotifications(updatedNotifications));
        if (data.res.type === 'accept') {
            store.dispatch(updateFriendList([...friends, data.res.id]))
        }
        dropMyRequest(data.res.id, _id)
    });

    socket.on("notification:delete:friend:request", (data) => {
        const { user: { friends, friendRequests } } = store.getState().auth
        let notifications = store.getState().event.notifications;
        notifications = notifications.filter(({ reveal }) => {
            return reveal.id !== data.oldId
        })

        store.dispatch(setNotifications(notifications))
        if (data.res.type === 'accept') {
            store.dispatch(updateFriendList([...friends, data.res.id]))
        }

        store.dispatch(updateFriendRequest_auth(
            friendRequests.filter(({ from }) => from.toString() !== data.res.id.toString())
        ))
    })

    socket.on("withdraw:my:request", (data) => {
        dropMyRequest(data.to, store.getState().auth.user._id)
    })

    socket.on("withdraw:request", (data) => {
        const { user: { friendRequests } } = store.getState().auth
        const { notifications } = store.getState().event;
        const newNotifications = notifications.filter(({ reveal: { id } }) => (
            id !== data.notification
        ))

        store.dispatch(setNotifications(newNotifications))
        store.dispatch(updateFriendRequest_auth(
            friendRequests.filter(({ from }) => from.toString() !== data.another.toString())
        ))
    })


    socket.on("sent:new:friend:request", (data) => {
        const { user_information: viewed } = store.getState().profile
        if (viewed?._id !== data.to) return
        const from = store.getState().auth.user._id
        store.dispatch(updateFriendRequest([...(viewed.friendRequests ?? []), { from, status: "pending" }]))
    })

    socket.on("unfriend", (data) => {
        const { user: { friends } } = store.getState().auth
        if (data.deletedCon) store.dispatch(conversationRemoved(data.deletedCon))
        store.dispatch(updateFriendList(friends.filter((id) => id !== data.id)))
    })

    // Mình vừa chặn hoặc bỏ chặn ai đó, có thể từ thiết bị khác
    socket.on("block:changed", ({ id, deletedCon }) => {
        const { _id } = store.getState().auth.user
        if (deletedCon) store.dispatch(conversationRemoved(deletedCon))
        dropMyRequest(id, _id)
        store.dispatch(fetchUser())
        store.dispatch(loadNotifications(_id))
    })

    // Có thông báo từ hệ thống: tải lại cả danh sách cho đơn giản
    socket.on("notification:refresh", () => { store.dispatch(loadNotifications(store.getState().auth.user._id)) })

    socket.on("notification:delete", (data) => {
        const curNotifications = store.getState().event.notifications;
        const newNotifications = curNotifications.filter(({ reveal: { id } }) => (
            id !== data.notificationId
        ))

        store.dispatch(setNotifications(newNotifications))
    })

    socket.on("notification:read", (data) => {
        const curNotifications = store.getState().event.notifications;
        const newNotifications = curNotifications.map((no) => {
            if (no.reveal.id === data.notificationId) {
                return {
                    ...no,
                    reveal: {
                        ...no.reveal,
                        unread: false
                    }
                }
            }
            return no
        })
        store.dispatch(setNotifications(newNotifications))
    })

    // tính năng chat
    // Server đã cho socket vào các phòng. Khi kết nối lại, tải bù những gì bỏ lỡ lúc mất mạng.
    socket.on("chat:ready", () => {
        const { listStatus, rooms, selectedId } = store.getState().chat
        if (listStatus !== "idle") store.dispatch(loadConversations())
        if (selectedId && rooms[selectedId]) store.dispatch(loadLatest(selectedId))
    })
    socket.on("message:new", (message) => {
        store.dispatch(messageReceived({ message, isMine: message.sender._id === store.getState().auth.user?._id }))
    })
    const relay = {
        "conversation:new": conversationAdded,
        "conversation:update": conversationUpdated,
        "message:edit": messageEdited,
        "message:preview": previewAttached,
        "message:delete": messageDeleted,
        "message:pin": pinChanged,
        "message:un:pin": pinChanged,
        "message:read": messagesRead,
        "unread:update": unreadChanged
    }
    Object.entries(relay).forEach(([event, action]) => socket.on(event, (data) => store.dispatch(action(data))))
    socket.on("conversation:removed", ({ conversationId }) => store.dispatch(conversationRemoved(conversationId)))

    // tính năng cập nhật avatar
    socket.on("upload:avatar", (data) => {
        store.dispatch(updateAvatar(data.url))
        store.dispatch(setAvatar(data.url))
    })


    // ghép trận: mỗi lần kết nối lại server đều gửi trạng thái hiện tại
    socket.on("match:state", (data) => {
        store.dispatch(matchStateReceived(data))
        const { game } = store.getState().onlineGame
        // Mở lại trang giữa ván, hoặc ván đã xong trong lúc mất mạng
        if (data.status === "playing" && game?.matchId !== data.matchId) socket.emit("game:sync", { matchId: data.matchId })
        else if (game && !game.result) {
            socket.emit("game:sync", { matchId: game.matchId }, (reply) => {
                if (reply.code === "MATCH_NOT_FOUND") store.dispatch(gameClosed())
            })
        }
    })
    socket.on("game:state", (data) => { store.dispatch(gameReceived(data)) })
    socket.on("disconnect", () => { store.dispatch(matchStateLost()) })
}