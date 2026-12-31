import { useEffect } from 'react'
import { DoneAll } from '@mui/icons-material'
import friendly from '../../assets/image/f_user_friendly.webp'
import variety from '../../assets/image/f_varity_game.webp'
import highComplete from '../../assets/image/hero-page-gif-bg.webp'

export default function Features() {
    const tick = <DoneAll sx={
        {
            color: "var(--success)",
            marginRight: ".3rem"
        }
    }/>

    useEffect(() => {
        const features = Array.from(document.querySelectorAll('.feature-item'));
        if (!features.length) return;

        const handleScroll = () => {
            features.forEach(element => {
                const rect = element.getBoundingClientRect();
                const isVisible = rect.top < window.innerHeight * 0.8; // Khi element cách top 80% màn hình

                if (isVisible) {
                    element.classList.add('visible');
                }
            });
        };

        window.addEventListener('scroll', handleScroll);

        handleScroll();

        return () => {
            window.removeEventListener('scroll', handleScroll);
        };
    }, []);

    return (
        <section className="features">
            <div className="homepage-container">
                <div className="feature-item">
                    <div className="feature-image">
                        <img src={variety} alt="Nhiều thể loại trò chơi" width="800" height="651" loading="lazy" />
                    </div>
                    <div className="feature-text">
                        <h2>Đủ thể loại trò chơi</h2>
                        <p>Từ cổ điển tới hiện đại, hợp với mọi lứa tuổi và sở thích</p>
                        <ul className="feature-list">
                            <li>{tick} Đấu trí: Cờ vua, Sudoku, Cờ caro</li>
                            <li>{tick} Giải trí: Rắn săn mồi, Dò mìn</li>
                            <li>{tick} Rèn luyện: Gõ nhanh, Lật thẻ</li>
                            <li>{tick} Ngôn ngữ: Wordle</li>
                        </ul>
                    </div>
                </div>

                <div className="feature-item">
                    <div className="feature-image">
                        <img src={friendly} alt="Giao diện dễ dùng" width="800" height="649" loading="lazy" />
                    </div>
                    <div className="feature-text">
                        <h2>Giao diện thân thiện, dễ dùng</h2>
                        <p>Thiết kế hiện đại, dễ hiểu, giúp bạn làm quen nhanh và chơi thoải mái.</p>
                        <ul className="feature-list">
                            <li>{tick} Chơi được trên mọi thiết bị</li>
                            <li>{tick} Có hướng dẫn cho từng trò chơi</li>
                            <li>{tick} Điều khiển đơn giản</li>
                            <li>{tick} Tải nhanh, chạy mượt</li>
                        </ul>
                    </div>
                </div>

                <div className="feature-item">
                    <div className="feature-image">
                        <img src={highComplete} alt="Những trận đấu hấp dẫn" width="480" height="200" loading="lazy" />
                    </div>
                    <div className="feature-text">
                        <h2>Trận đấu hấp dẫn, kịch tính</h2>
                        <p>Vào trận, khoe điểm số, thành tích và so tài với bạn bè.</p>
                        <ul className="feature-list">
                            <li>{tick} Bảng xếp hạng chung</li>
                            <li>{tick} So tài với bạn bè</li>
                            <li>{tick} Chia sẻ thành tích</li>
                            <li>{tick} Bàn chiến thuật</li>
                        </ul>
                    </div>
                </div>
            </div>
        </section>
    )
}