import { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import {
    deleteKey,
    guessedLocal,
    loadingGame,
    startLocal,
    syncRanked,
    typingKey
} from "../../redux/features/wordle"
import { open, close } from "../../redux/features/modal"
import { errorMessage } from '../../features/auth/authApi'
import api from '../../lib/api'
import WORDS from '../../VocabResource'
import Panel from './Panel';
import MainGrid from './MainGird';
import VirtualKeyBoard from './VirtualKeyBoard'
import Logger from '../../Components/Logger/Logger'
import Modal from "../../Components/Modal/Modal"
import WordleModal from './WordleModal';
import { scoreGuess } from './scoreGuess';
import '../../assets/styles/Wordle.css'

// Danh sách gốc lẫn vài từ sai độ dài
const wordsOf = (length) => WORDS[length].filter((word) => word.length === length)
const pickWord = (length) => {
    const words = wordsOf(length)
    return words[Math.floor(Math.random() * words.length)]
}

const Wordle = () => {
    const wordle = useSelector((state) => state.wordle)
    const modal = useSelector((state) => state.modal)
    const userId = useSelector((state) => state.auth.user?._id)
    const authReady = useSelector((state) => state.auth.status !== 'loading')
    const dispatch = useDispatch()

    const [log, setLog] = useState({
        'message': '',
        'type': 'info'
    })
    const [confirming, setConfirming] = useState(false)
    const latest = useRef(0) // câu trả lời của lần mở ván cũ thì bỏ qua
    const sending = useRef(false)

    const { lengthWord, gameStatus, gameId, guesses, currentGuess, targetWord } = wordle
    const notify = (message, type = 'info') => setLog({ message, type })

    /**
     * Khách chơi tại máy. Người đã đăng nhập chơi ván do server giữ, đang dở thì chơi tiếp.
     * `abandon` là id của ván muốn bỏ.
     */
    const begin = useCallback(async (abandon) => {
        latest.current += 1
        const turn = latest.current
        dispatch(close())
        if (!userId) {
            dispatch(startLocal(pickWord(lengthWord)))
            return
        }
        dispatch(loadingGame())
        try {
            const { data } = await api.post('/game/wordle/start', { length: lengthWord, abandon })
            if (turn === latest.current) dispatch(syncRanked(data))
        } catch (error) {
            if (turn !== latest.current) return
            dispatch(startLocal(pickWord(lengthWord)))
            setLog({ message: `${errorMessage(error)} Ván này không được ghi nhận.`, type: 'error' })
        }
    }, [dispatch, lengthWord, userId])

    useEffect(() => {
        if (authReady) begin()
        return () => { latest.current += 1 }
    }, [authReady, begin])

    /** Bỏ ván xếp hạng đang dở là thua, nên phải hỏi lại. */
    const newGame = () => {
        if (gameId && gameStatus === 'playing' && guesses.length) setConfirming(true)
        else begin()
    }

    const sendGuess = async (word) => {
        if (sending.current) return
        sending.current = true
        const turn = latest.current
        try {
            const { data } = await api.post(`/game/wordle/${gameId}/guess`, { word, row: guesses.length })
            if (turn !== latest.current) return
            dispatch(syncRanked(data))
            if (data.result) dispatch(open())
        } catch (error) {
            if (turn !== latest.current) return
            notify(errorMessage(error), 'error')
            // Ván đã kết thúc hoặc bị bỏ ở tab khác: lấy lại ván hiện tại.
            if (error.response?.status === 404) begin()
        } finally {
            sending.current = false
        }
    }

    const handleSubmitGuess = () => {
        if (currentGuess.length !== lengthWord) {
            notify('Từ chưa đủ chữ cái')
            return
        }

        const word = currentGuess.toLowerCase()
        if (!wordsOf(lengthWord).includes(word)) {
            notify('Từ này không có trong từ điển')
            return
        }

        if (gameId) {
            sendGuess(word)
            return
        }
        dispatch(guessedLocal({ word: currentGuess, result: scoreGuess(word, targetWord) }))
        if (word === targetWord || guesses.length + 1 >= 6) dispatch(open())
    }

    const handlePressKey = (key) => {
        if (gameStatus !== 'playing' || sending.current) return
        if (key === 'ENTER') {
            handleSubmitGuess();
        } else if (key === 'DELETE') {
            if (currentGuess.length > 0) dispatch(deleteKey())
        } else if (currentGuess.length < lengthWord) {
            dispatch(typingKey(key))
        }
    }

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (gameStatus !== 'playing' || confirming || e.ctrlKey || e.metaKey || e.altKey) return;
            // Đang mở danh sách chọn độ dài từ
            if (e.target.closest?.('[role="listbox"], [role="combobox"]')) return;
            // Enter trên một liên kết là để mở liên kết đó
            if (e.key === 'Enter' && e.target.closest?.('a')) return;

            const key = e.key === 'Backspace' ? 'DELETE' : e.key.toUpperCase();
            if (key !== 'ENTER' && key !== 'DELETE' && !/^[A-Z]$/.test(key)) return;
            // Nút vừa bấm chuột vẫn đang được chọn, không chặn thì Enter sẽ bấm lại nút đó.
            e.preventDefault();
            handlePressKey(key);
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    })

    return (
        <div className="wordle-container">
            <div className="wordle-card flex-div">
                <Panel newGame={newGame} />

                {/* Game Grid */}
                <MainGrid log={log} />

                <VirtualKeyBoard handlePressKey={handlePressKey} />
            </div>
            <Logger log={log} setLog={setLog} />
            {modal.value &&
                <Modal>
                    <WordleModal newGame={newGame} />
                </Modal>
            }
            <Dialog open={confirming} onClose={() => setConfirming(false)}>
                <DialogTitle sx={{ fontSize: 18 }}>Bỏ ván này?</DialogTitle>
                <DialogContent sx={{ fontSize: 'var(--fs-base)' }}>Ván đang chơi sẽ tính là thua và chuỗi thắng của bạn về 0.</DialogContent>
                <DialogActions>
                    <Button sx={{ fontSize: 'var(--fs-base)' }} onClick={() => setConfirming(false)}>Chơi tiếp</Button>
                    <Button sx={{ fontSize: 'var(--fs-base)' }} color="error" onClick={() => { setConfirming(false); begin(gameId) }}>Bỏ ván</Button>
                </DialogActions>
            </Dialog>
        </div>
    );
};

export default Wordle;
