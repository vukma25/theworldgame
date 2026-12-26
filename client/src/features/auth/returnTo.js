const KEY = 'auth:returnTo';

/** Nhớ trang đang xem để quay lại sau khi đăng nhập, kể cả khi phải đi vòng qua Google/Facebook. */
export const saveReturnTo = ({ pathname, search = '' }) => sessionStorage.setItem(KEY, pathname + search);

export const takeReturnTo = () => {
    const path = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    // Chỉ nhận đường dẫn nội bộ.
    return path && /^\/(?![/\\])/.test(path) ? path : '/';
};
