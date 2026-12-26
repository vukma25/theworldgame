import { parseCookie } from 'cookie';
import { authenticate, COOKIE } from '../modules/iam/index.js';

/** Socket dùng chung cách xác thực với HTTP: access token và cookie phiên. */
export const socketMiddleware = async (socket, next) => {
    try {
        const { user, session } = await authenticate({
            accessToken: socket.handshake.auth?.accessToken,
            cookieValue: parseCookie(socket.handshake.headers.cookie ?? '')[COOKIE.SESSION],
        });
        socket.user = user;
        socket.sessionId = String(session._id);
        next();
    } catch (error) {
        const failure = new Error('Authentication error');
        failure.data = { code: error.code ?? 'UNAUTHENTICATED' };
        next(failure);
    }
};
