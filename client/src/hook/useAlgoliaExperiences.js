
import { useEffect, useRef } from 'react';

export function useAlgoliaExperiences(opts) {
    const injected = useRef(false);

    useEffect(() => {
        // Chỉ inject script 1 lần duy nhất
        if (!injected.current) {
            injected.current = true;

            const { src, ...params } = opts;
            const url = new URL(src);

            // Thêm params vào URL
            Object.keys(params).forEach(key => {
                if (params[key]) url.searchParams.set(key, params[key]);
            });

            // Tạo và thêm script vào head
            const script = document.createElement('script');
            script.src = url.href;
            document.head.appendChild(script);

            // Cleanup khi component unmount
            return () => {
                // Kiểm tra xem có component nào khác đang dùng không
                // Nếu không thì remove script
                if (window.AlgoliaExperiences) {
                    window.AlgoliaExperiences.dispose();
                }
            };
        }
    }, []); // Chạy 1 lần khi mount

    // Re-run khi component re-render (nếu cần)
    useEffect(() => {
        if (window.AlgoliaExperiences) {
            window.AlgoliaExperiences.run();
        }
    });
}