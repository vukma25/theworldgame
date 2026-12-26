import axios from 'axios';
import { baseURL, endSession, getAccessToken, refreshSession } from '../features/auth/session';

const api = axios.create({ baseURL, withCredentials: true });

// Các mã này nghĩa là access token không còn dùng được, thử đổi token mới bằng cookie.
const REFRESHABLE = ['UNAUTHENTICATED', 'TOKEN_EXPIRED', 'TOKEN_INVALID', 'SESSION_INVALID'];
const ENDED = ['SESSION_LOST', 'ACCOUNT_BANNED'];

api.interceptors.request.use((config) => {
    const token = getAccessToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

api.interceptors.response.use((response) => response, async (error) => {
    const { config, response } = error;
    const code = response?.data?.code;

    if (ENDED.includes(code) && getAccessToken()) endSession();
    if (!REFRESHABLE.includes(code) || config._retried) return Promise.reject(error);

    const user = await refreshSession().catch(() => null);
    if (!user) return Promise.reject(error);
    return api({ ...config, _retried: true });
});

export default api;
