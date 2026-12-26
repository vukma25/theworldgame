/** Chạy `job` đều đặn, nhịp trước chưa xong thì bỏ qua nhịp sau. Trả về hàm dừng. */
export const startTicker = (name, everyMs, job) => {
    let isBusy = false;
    let isFailing = false;
    const timer = setInterval(async () => {
        if (isBusy) return;
        isBusy = true;
        try {
            await job();
            isFailing = false;
        } catch (error) {
            // Redis chết thì nhịp nào cũng lỗi, chỉ ghi lần đầu
            if (!isFailing) console.error(`[${name}] Tạm ngừng:`, error.message);
            isFailing = true;
        } finally {
            isBusy = false;
        }
    }, everyMs);
    return () => clearInterval(timer);
};
