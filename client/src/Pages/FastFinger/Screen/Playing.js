import { useSelector } from 'react-redux'
import { getProgress } from '../Functions'
import TextBox from '../TextBox'
import TypingBox from '../TypingBox'
import Timer from '../Timer'

export default function Playing({ endGame }) {
    const { wpm, accuracy, currentIndex, targetParagraph, options } = useSelector((state) => state.fastfinger)

    return (
        <>
            <div className="game-stats">
                <div><span>Còn lại</span><Timer duration={options.duration} endGame={endGame} /></div>
                <div><span>Tốc độ</span><strong>{Math.round(wpm)}</strong> <small>từ/phút</small></div>
                <div><span>Chính xác</span><strong>{Math.round(accuracy)}</strong> <small>%</small></div>
            </div>
            <div className="typing-card">
                <div className="typing-progress"><div style={{ width: `${getProgress(targetParagraph, currentIndex)}%` }} /></div>
                <TextBox />
                <TypingBox endGame={endGame} />
            </div>
        </>
    )
}
