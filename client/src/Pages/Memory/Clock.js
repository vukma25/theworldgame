import { useContext } from 'react';
import { formatTime } from './Function';
import { UseClock } from '../../Components/ClockBase/ClockBase';

export default function Clock() {
    const clock = useContext(UseClock)

    return (
        <div>
            <span>Còn lại</span>
            <strong className={clock.minute === 0 && clock.second <= 10 ? 'is-low' : undefined}>{formatTime(clock)}</strong>
        </div>
    )
}
