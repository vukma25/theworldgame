
import { configureStore, combineReducers } from '@reduxjs/toolkit'
import { onSessionChange } from '../../features/auth/session'
import mineSweeperReducer from "../features/minesweeper";
import onlineGameReducer from "../features/onlineGame"
import matchmakingReducer from "../features/matchmaking"
import memoryReducer from "../features/memory";
import sudokuReducer from "../features/sudoku";
import wordleReduer from "../features/wordle";
import fastFingerReducer from "../features/fastfinger"
import charReducer from "../features/chat"
import authSlice, { sessionChanged } from "../features/auth"
import modalReducer from "../features/modal";
import socketReducer from "../features/socket"
import eventSocketReducer from "../features/eventSocket"
import userReducer from "../features/user"
import menuReducer from "../features/menu"
import profileReducer from "../features/profile"
import siteReducer from "../features/site"



const rootReducer = combineReducers({
    memory: memoryReducer,
    matchmaking: matchmakingReducer,
    onlineGame: onlineGameReducer,
    minesweeper: mineSweeperReducer,
    sudoku: sudokuReducer,
    wordle: wordleReduer,
    fastfinger: fastFingerReducer,
    chat: charReducer,
    auth: authSlice,
    modal: modalReducer,
    socket: socketReducer,
    event: eventSocketReducer,
    user: userReducer,
    menu: menuReducer,
    profile: profileReducer,
    site: siteReducer
})

export const store = configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware({
            serializableCheck: {
                // Ignore these action types
                ignoredActions: ['socket/connectSocket', 'menu/setAnchor'],
                // Ignore these field paths in all actions
                ignoredActionPaths: ['meta.arg.file', 'payload.socket', 'payload.user', 'payload.menu'],
                // Ignore these paths in the state
                ignoredPaths: ['socket.socket', 'user', 'menu.anchorEl'],
            },
        }),
})

onSessionChange((user) => store.dispatch(sessionChanged(user)))

// Phiên bản cũ lưu access token trong localStorage, xóa phần còn sót lại
localStorage.removeItem('persist:root')
