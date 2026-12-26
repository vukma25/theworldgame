import { useEffect, useRef } from 'react'
import { useSelector } from 'react-redux'

export default function TextBox() {
    const { targetParagraph, userInput, currentIndex } = useSelector((state) => state.fastfinger)
    const box = useRef(null)
    const current = useRef(null)

    // Giữ dòng đang gõ ở hàng thứ hai, để vẫn thấy hàng vừa gõ và các hàng sắp tới
    useEffect(() => {
        if (current.current) box.current.scrollTop = current.current.offsetTop - current.current.offsetHeight
    }, [currentIndex, targetParagraph])

    const stateOf = (word, index) => {
        if (index < userInput.length) return userInput[index] === word ? 'correct' : 'incorrect'
        return index === currentIndex ? 'current' : 'untyped'
    }

    return (
        <div className="typing-text" ref={box}>
            {targetParagraph.map((word, index) => (
                <span key={index} className={`word ${stateOf(word, index)}`} ref={index === currentIndex ? current : null}><span>{word}</span></span>
            ))}
        </div>
    )
}
