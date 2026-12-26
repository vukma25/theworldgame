import { createSlice } from '@reduxjs/toolkit'

const levels = [
    {
        'level': 0,
        'row': 0,
        'col': 0,
        'proportion': 0,
        'mine': 0,
        'flag': 0,
        'setTime': {
            isTime: true,
            duration: 0
        },
        'cells': []
    },
    {
        'level': 1,
        'row': 10,
        'col': 10,
        'proportion': 1.5,
        'mine': 15,
        'flag': 15,
        'setTime': {
            isTime: true,
            duration: 300
        },
        'cells': new Array(100).fill({
            opened: false,
            flag: false,
            isMine: false,
            mine: 0
        })
    },
    {
        'level': 2,
        'row': 15,
        'col': 15,
        'proportion': 2.5,
        'mine': 37,
        'flag': 37,
        'setTime': {
            isTime: true,
            duration: 420
        },
        'cells': new Array(225).fill({
            opened: false,
            flag: false,
            isMine: false,
            mine: 0
        })
    },
    {
        'level': 3,
        'row': 25,
        'col': 25,
        'proportion': 4,
        'mine': 100,
        'flag': 100,
        'setTime': {
            isTime: true,
            duration: 600
        },
        'cells': new Array(625).fill({
            opened: false,
            flag: false,
            isMine: false,
            mine: 0
        })
    },
    {
        'level': 4,
        'row': 20,
        'col': 20,
        'proportion': 1.5,
        'mine': 30,
        'flag': 30,
        'setTime': {
            isTime: true,
            duration: 600
        },
        'cells': new Array(400).fill({
            opened: false,
            flag: false,
            isMine: false,
            mine: 0
        }),
        'hidden': false
    }
]

const initialState = {
    //specific
    'level': 0,
    'row': 0,
    'col': 0,
    'proportion': 0,
    'mine': 0,
    'flag': 0,
    'setTime': {
        isTime: true,
        duration: 0
    },
    'cells': [],

    //general
    'tool': {
        'style': {
            display: 'none',
            top: 0,
            left: 0
        },
        'index': null
    },
    'hidden': false,
    'isInGame': false,
    'firstClick': true,
    'gameOver': false,
    'message': '',
    'logError': '',
    // Ván xếp hạng do server giữ: { gameId, result }. null là ván chơi tại máy.
    'ranked': null,
    // Tăng mỗi khi bắt đầu lại, để bỏ qua câu trả lời đến muộn của ván trước.
    'round': 0
}

const mineSweeperSlice = createSlice({
    name: "minesweeper",
    initialState,
    reducers: {
        rows: (state, action) => {
            state.row = action.payload
            state.mine = Math.floor((state.col + action.payload) / 2 * state.proportion)
            state.flag = Math.floor((state.col + action.payload) / 2 * state.proportion)
            state.cells = new Array(action.payload * state.col).fill({
                opened: false,
                flag: false,
                isMine: false,
                mine: 0
            })
            state.tool.style.display = "none"
        },
        columns: (state, action) => {
            state.col = action.payload
            state.mine = Math.floor((state.row + action.payload) / 2 * state.proportion)
            state.flag = Math.floor((state.row + action.payload) / 2 * state.proportion)
            state.cells = new Array(action.payload * state.row).fill({
                opened: false,
                flag: false,
                isMine: false,
                mine: 0
            })
            state.tool.style.display = "none"
        },
        proportion: (state, action) => {
            state.proportion = action.payload
            state.mine = Math.floor((state.row + state.col) / 2 * action.payload)
            state.flag = Math.floor((state.row + state.col) / 2 * action.payload)
            state.cells = new Array(state.col * state.row).fill({
                opened: false,
                flag: false,
                isMine: false,
                mine: 0
            })
            state.tool.style.display = "none"
        },
        time: (state) => {
            state.setTime.isTime = !state.setTime.isTime
            state.tool.style.display = "none"
        },
        duration: (state, action) => {
            state.setTime.duration = action.payload
            state.tool.style.display = "none"
        },
        difficulties: (state, action) => {
            return {
                ...state,
                'tool': {
                    ...state.tool,
                    'style': {
                        ...state.tool.style,
                        display: 'none'
                    },
                    'index': null
                },
                'isInGame': false,
                'firstClick': true,
                'gameOver': false,
                'message': '',
                'logError': '',
                'ranked': action.payload.ranked ? { gameId: null, result: null } : null,
                'round': state.round + 1,
                ...levels[action.payload.level]
            }
        },
        toggleSettings: (state) => {
            state.hidden = !state.hidden
            state.tool.style.display = "none"
        },
        inGame: (state) => {
            state.isInGame = true
            state.hidden = true
            state.tool.style.display = "none"
        },
        resetSettings: (state) => {
            return {
                ...state,
                ...levels[4],
                'firstClick': true,
                'isInGame': false,
                'tool': {
                    ...state.tool,
                    'style': {
                        ...state.tool.style,
                        display: 'none'
                    }
                },
                'gameOver': false,
                'message': '',
                'logError': ''
            }
        },
        openCell: (state, action) => {
            return {
                ...state,
                ...action.payload,
                'firstClick': state.level !== 4 || state.isInGame ?
                    false : action.payload.firstClick,
                'tool': {
                    ...state.tool,
                    'style': {
                        ...state.tool.style,
                        display: 'none'
                    }
                }
            }
        },
        bindFlag: (state, action) => {
            return {
                ...state,
                ...action.payload,
                'tool': {
                    ...state.tool,
                    'style': {
                        ...state.tool.style,
                        display: 'none'
                    }
                }
            }
        },
        resetGame: (state, action) => {
            return {
                ...state,
                ...initialState,
                'ranked': action.payload.ranked ? { gameId: null, result: null } : null,
                'round': state.round + 1,
                ...levels[state.level]
            }
        },
        timeout: (state, action) => {
            state.message = action.payload
            state.gameOver = true
            state.tool.style.display = "none"
        },
        tooltip: (state, action) => {
            state.tool = Object.assign(state.tool, action.payload)
        },
        unmounted: (state) => {
            return {
                ...state,
                ...initialState,
                'round': state.round + 1
            }
        },
        rankedReady: (state, action) => {
            const { round, gameId } = action.payload
            if (round !== state.round) return
            state.ranked = gameId ? { gameId, result: null } : null
        },
        rankedPending: (state, action) => {
            const { index, pending } = action.payload
            state.cells[index].pending = pending
            state.tool.style.display = "none"
        },
        rankedOpened: (state, action) => {
            const { opened, result } = action.payload
            const counts = new Map(opened)
            const mines = new Set(result?.mines)
            // Lần mở đầu tiên bỏ hết cờ cắm thử, giống ván chơi tại máy.
            const clearFlags = state.firstClick && opened.length > 0
            const cells = state.cells.map((cell, index) => {
                const isOpened = cell.opened || counts.has(index)
                return {
                    ...cell,
                    opened: isOpened,
                    mine: counts.get(index) ?? cell.mine,
                    isMine: mines.has(index),
                    flag: cell.flag && !clearFlags && !isOpened
                }
            })
            if (opened.length) state.firstClick = false
            state.cells = cells
            state.flag = state.mine - cells.filter(({ flag }) => flag).length
            if (!result) return
            state.ranked.result = result
            state.gameOver = true
            state.message = {
                win: 'Tuyệt vời! Bạn đã thắng',
                mine: 'Ôi không! Bạn giẫm phải mìn rồi',
            }[result.status === 'win' ? 'win' : result.reason] ?? 'Hết giờ'
        },
        rankedEnded: (state, action) => {
            state.ranked = null
            state.gameOver = true
            state.message = action.payload
        }
    }
})

export const {
    rows,
    columns,
    proportion,
    time,
    duration,
    difficulties,
    toggleSettings,
    inGame,
    resetSettings,
    openCell,
    bindFlag,
    resetGame,
    timeout,
    tooltip,
    unmounted,
    rankedReady,
    rankedPending,
    rankedOpened,
    rankedEnded
} = mineSweeperSlice.actions

export default mineSweeperSlice.reducer