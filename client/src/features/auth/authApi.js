import api from '../../lib/api';
import { baseURL } from './session';

const post = (path, body) => api.post(`/auth${path}`, body ?? {}).then(({ data }) => data);

/** Mọi lời gọi tới module xác thực. Kết quả luôn có status: authenticated | challenge | done | none */
export const authApi = {
    register: (body) => post('/register', body),
    login: (body) => post('/login', body),
    forgotPassword: (email) => post('/password/forgot', { email }),
    resetPassword: (password) => post('/password/reset', { password }),
    logout: () => post('/logout'),

    getFlow: () => api.get('/auth/flow').then(({ data }) => data),
    cancelFlow: () => api.delete('/auth/flow').then(({ data }) => data),
    verifyFlow: (code) => post('/flow/verify', { code }),
    resendFlow: () => post('/flow/resend'),

    getSecurity: () => api.get('/auth/security').then(({ data }) => data),
    startStepUp: (action) => post('/step-up', { action }),
    resendStepUp: (action) => post('/step-up/resend', { action }),
    verifyStepUp: (action, code) => post('/step-up/verify', { action, code }),
    setupTotp: () => post('/totp/setup'),
    enableTotp: (code) => post('/totp/enable', { code }),
    disableTotp: () => post('/totp/disable'),
    renewBackupCodes: () => post('/totp/backup-codes'),
    changePassword: (body) => post('/password/change', body),
    changeEmail: (email) => post('/email/change', { email }),
    allowLink: (provider) => post('/link', { provider }),
    confirmEmail: (code) => post('/email/confirm', { code }),
};

export const providerUrl = (provider) => `${baseURL}/auth/${provider}`;

export const errorMessage = (error) => error.response?.data?.message
    ?? 'Dịch vụ đang bận hoặc đang bảo trì, vui lòng thử lại sau';
export const errorCode = (error) => error.response?.data?.code;
