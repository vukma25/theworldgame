import axios from 'axios';
import { API_URL } from '../../lib/serverUrl';

/**
 * Phiên đăng nhập phía trình duyệt.
 * Access token chỉ nằm trong bộ nhớ, không ghi vào localStorage hay Redux. Khi mở lại trang,
 * cookie HttpOnly đổi lấy token mới; mất cookie thì phiên kết thúc.
 */
export const baseURL = API_URL;

let accessToken = null;
let refreshing = null;
let onChange = () => { };

export const getAccessToken = () => accessToken;

/** Store đăng ký ở đây để biết khi phiên bắt đầu (user) hoặc kết thúc (null). */
export const onSessionChange = (listener) => { onChange = listener; };

export const startSession = ({ accessToken: token, user }) => {
    accessToken = token;
    onChange(user);
};

export const endSession = () => {
    accessToken = null;
    onChange(null);
};

/** Nhiều yêu cầu cùng hết hạn chỉ làm mới một lần. Mất mạng thì ném lỗi, không đăng xuất. */
export const refreshSession = () => {
    refreshing ??= axios.post(`${baseURL}/auth/refresh`, {}, { withCredentials: true })
        .then(({ data }) => {
            if (data.status !== 'authenticated') {
                endSession();
                return null;
            }
            startSession(data);
            return data.user;
        })
        .catch((error) => {
            if ([401, 403].includes(error.response?.status)) {
                endSession();
                return null;
            }
            throw error;
        })
        .finally(() => { refreshing = null; });
    return refreshing;
};
