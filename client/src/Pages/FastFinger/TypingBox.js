
import { useState, useEffect, useRef } from 'react'
import { useSelector, useDispatch } from 'react-redux';
import { scoreTyping } from '../../VocabResource/typing'
import { typing } from '../../redux/features/fastfinger';

export default function TypingBox({ endGame }) {
    const {
        status, userInput, startTime, targetParagraph, currentIndex
    } = useSelector((state) => state.fastfinger)
    const dispatch = useDispatch()

    const [buffer, setBuffer] = useState('')
    const inputRef = useRef(null);

    const handlePreprocessingInput = (input) => {
        if (input === '\n' || input === ' ') return ''

        const regex = /\s[^\s]+/;

        if (regex.test(input)) {
            const posSpace = input.match(regex).index;
            const filteredInput = input.slice(0, posSpace);
            return filteredInput;
        }

        return input;
    }

    const handleInputChange = (e) => {
        if (status !== 'playing') return;

        let value = handlePreprocessingInput(e.target.value);
        let newIndex = currentIndex;

        if (value.slice(-1) === ' ' || value.slice(-1) === '\n') {
            newIndex += 1
            // Bàn phím điện thoại có thể chèn cả từ kèm dấu cách trong một lần, nên lấy từ ô nhập chứ không lấy lần gõ trước
            const word = value.slice(0, -1)

            const { correct, incorrect, wpm, accuracy } = scoreTyping([...userInput, word], targetParagraph, Date.now() - startTime)

            dispatch(typing({
                buffer: word,
                newIndex,
                correct,
                incorrect,
                wpm,
                accuracy
            }))
            setBuffer('')
        } else {
            setBuffer(value)
        }

        if (newIndex >= targetParagraph.length) {
            endGame();
        }
    }

    useEffect(() => {
        if (status === 'playing') {
            inputRef.current?.focus();
        }
        setBuffer('')
    }, [status]);

    const isWrong = !targetParagraph[currentIndex]?.startsWith(buffer)

    return (
        <textarea
            ref={inputRef} rows={1} value={buffer} onChange={handleInputChange} disabled={status !== 'playing'}
            className={`typing-input${isWrong ? ' is-wrong' : ''}`} placeholder="Bắt đầu gõ ở đây" aria-label="Gõ từ đang được tô sáng"
            autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false}
        />
    )
}
