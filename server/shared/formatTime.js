/** Giờ Việt Nam, vì server có thể chạy ở múi giờ khác. */
export const formatTime = (date) => new Date(date).toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric',
});
