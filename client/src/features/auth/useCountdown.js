import { useEffect, useState } from 'react';

/** Đếm ngược theo đồng hồ thật, nên vẫn đúng khi tab bị trình duyệt tạm ngưng. */
export function useCountdown(seconds) {
    const [left, setLeft] = useState(seconds);

    useEffect(() => {
        const deadline = Date.now() + seconds * 1000;
        const tick = () => setLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
        tick();
        const timer = setInterval(tick, 1000);
        return () => clearInterval(timer);
    }, [seconds]);

    return left;
}
