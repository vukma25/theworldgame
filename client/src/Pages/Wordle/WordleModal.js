import { useSelector, useDispatch } from "react-redux"
import { Button } from '@mui/material'
import { close } from "../../redux/features/modal"
import { Close } from "@mui/icons-material"
import RankedNote from '../../Components/RankedNote/RankedNote'

export default function WordleModal({ newGame }) {
    const { targetWord, gameStatus, result } = useSelector((state) => state.wordle)
    const dispatch = useDispatch()

    return (
        <div className="wordle-modal">
            <div className="modal-content">
                <div className="inform">
                    <h1 className="inform-title">{gameStatus === 'won' ? 'Bạn thắng!' : 'Bạn thua!'}</h1>
                    <Close
                        className="inform-close"
                        onClick={() => { dispatch(close()) }} />
                </div>
                <div className="result">
                    <div className="result-title">Đáp án là:</div>
                    <div className="result-content">
                        {targetWord.toUpperCase().split('').map((char, index) => (
                            <span
                                key={index}
                                className="char">{char}
                            </span>
                        ))}
                    </div>
                </div>
                <div className="links">
                    <span className="links-title">Từ này nghĩa là gì?</span>
                    <a
                        href={`https://translate.google.com/?sl=en&tl=vi&text=${targetWord}&op=translate`}
                        target="_blank" rel="noreferrer">Google Dịch
                    </a>
                    <a
                        href={`https://dictionary.cambridge.org/dictionary/english/${targetWord}`}
                        target="_blank" rel="noreferrer">Từ điển Cambridge
                    </a>
                </div>

                {result?.status === 'win' && <p style={{ fontSize: 'var(--fs-base)', textAlign: 'center' }}>Chuỗi thắng hiện tại: {result.streak}</p>}
                <RankedNote result={result} best={`${result?.bestStreak} ván thắng liên tiếp`} />
                <Button
                    className="reset-btn"
                    onClick={newGame}
                >Ván mới</Button>
            </div>
        </div>
    )

}