import jwt from 'jsonwebtoken';
import env from '../../../config/env.js';
import { TTL } from '../constants.js';
import { unauthenticated } from '../errors.js';

const CLAIMS = { issuer: 'theworldgame', audience: 'theworldgame-api' };

export const signAccessToken = ({ userId, sessionId, role }) => jwt.sign(
    { sid: String(sessionId), role },
    env.secrets.access,
    { ...CLAIMS, algorithm: 'HS256', subject: String(userId), expiresIn: TTL.ACCESS },
);

export const verifyAccessToken = (token) => {
    try {
        const { sub, sid, role } = jwt.verify(token, env.secrets.access, { ...CLAIMS, algorithms: ['HS256'] });
        return { userId: sub, sessionId: sid, role };
    } catch (error) {
        throw unauthenticated(error.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID');
    }
};
