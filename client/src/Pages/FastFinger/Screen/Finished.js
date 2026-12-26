import { useSelector } from 'react-redux'
import RankedNote from '../../../Components/RankedNote/RankedNote'

const RATINGS = [
    [60, 'Siêu nhanh! Xem bảng xếp hạng để biết bạn đứng thứ mấy.'],
    [44, 'Tốt lắm! Bạn gõ khá nhanh.'],
    [32, 'Ở mức trung bình. Cố lên nhé!'],
    [15, 'Hơi chậm. Luyện thêm sẽ nhanh hơn.'],
    [0, 'Ai cũng phải bắt đầu. Thử lại nhé!']
]

export default function Finished({ bestWpm }) {
    const { wpm, accuracy, correctChars, currentIndex, result, submit } = useSelector((state) => state.fastfinger)
    const signedIn = useSelector((state) => Boolean(state.auth.user))
    const isRecord = signedIn ? result?.isRecord && result.status === 'win' : wpm > bestWpm

    return (
        <div className="typing-card typing-intro">
            <div className="typing-score">{Math.round(wpm)}<small>từ/phút</small></div>
            {isRecord && <span className="typing-badge">Kỷ lục mới</span>}
            <p>{RATINGS.find(([least]) => wpm >= least)[1]}</p>
            <dl className="typing-facts">
                <div><dt>Chính xác</dt><dd>{Math.round(accuracy)}%</dd></div>
                <div><dt>Số từ</dt><dd>{currentIndex}</dd></div>
                <div><dt>Ký tự đúng</dt><dd>{correctChars}</dd></div>
            </dl>
            {submit === 'sending' && <p>Đang chấm điểm...</p>}
            {submit === 'failed' && <p>Bài này không được ghi nhận.</p>}
            {signedIn && !result && !submit && <p>Bài gõ lại đoạn cũ không tính vào bảng xếp hạng.</p>}
            <RankedNote result={result} best={`${Math.round(result?.best?.wpm)} từ/phút, chính xác ${Math.round(result?.best?.accuracy)}%`} />
        </div>
    )
}
