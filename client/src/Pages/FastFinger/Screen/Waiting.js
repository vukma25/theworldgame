import { findGame } from '../../../Components/Navbar/Static/Links'

export default function Waiting({ duration }) {
    return (
        <div className="typing-card typing-intro">
            {findGame('/fastfinger').icon}
            <h2>Bạn gõ nhanh cỡ nào?</h2>
            <p>Gõ từng từ rồi nhấn phím cách để sang từ sau. Bạn có {duration} giây.</p>
        </div>
    )
}
