import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import passport from 'passport';
import env from './config/env.js';
import { iamRouter } from './modules/iam/index.js';
import conversationRouter from './routers/conversation.js';
import gameRouter from './routers/games/index.js';
import messageRouter from './routers/message.js';
import notificationRouter from './routers/notification.js';
import userRouter from './routers/user.js';
import { adminRouter } from './modules/admin/index.js';
import { articleRouter } from './modules/article/index.js';
import { fastfingerRouter } from './modules/fastfinger/index.js';
import { leaderboardRouter } from './modules/leaderboard/index.js';
import { linkRouter } from './modules/link/index.js';
import { matchRouter } from './modules/match/index.js';
import { memoryRouter } from './modules/memory/index.js';
import { minesweeperRouter } from './modules/minesweeper/index.js';
import { reportRouter } from './modules/report/index.js';
import { requireOpenGame, siteRouter } from './modules/site/index.js';
import { shopRouter } from './modules/shop/index.js';
import { snakeRouter } from './modules/snake/index.js';
import { sudokuRouter } from './modules/sudoku/index.js';
import { wordleRouter } from './modules/wordle/index.js';
import { searchRouter } from './modules/search/index.js';
import { AppError, errorHandler } from './shared/errors.js';
import { rateLimit } from './shared/rateLimit.js';

const API_LIMIT = { name: 'api-ip', limit: 300, windowSec: 10 * 60, failOpen: true };
const GAME_LIMIT = { name: 'game-ip', limit: 600, windowSec: 60, failOpen: true };
const SITE_LIMIT = { name: 'site-ip', limit: 120, windowSec: 60, failOpen: true };
const MESSAGE_LIMIT = { name: 'message-ip', limit: 240, windowSec: 60, failOpen: true };

/** Gắn middleware và router vào app, tách khỏi việc kết nối và lắng nghe để test được. */
export const configureApp = (app, express) => {
    app.disable('x-powered-by');
    app.set('trust proxy', env.trustProxy);

    app.use(helmet());
    app.use(cors({ origin: env.clientOrigin, credentials: true, maxAge: 600 }));
    app.use(cookieParser());
    // Bài viết dài hơn mọi dữ liệu khác
    app.use('/api/admin/articles', express.json({ limit: '1mb' }));
    app.use(express.json({ limit: '100kb' }));
    app.use(passport.initialize());
    // Chat gọi API dày hơn hẳn phần còn lại nên có giới hạn riêng, đặt trước giới hạn chung.
    app.use('/api/message', rateLimit(MESSAGE_LIMIT), messageRouter);
    app.use('/api/link', linkRouter);
    // Gõ tới đâu tìm tới đó nên cũng có giới hạn riêng.
    app.use('/api/search', searchRouter);
    // Khách cũng cần biết game nào đang đóng
    app.use('/api/site', rateLimit(SITE_LIMIT), siteRouter);
    // Mỗi nước đi là một yêu cầu nên cần giới hạn riêng, rộng hơn.
    app.post('/api/game/:game/start', rateLimit(GAME_LIMIT), requireOpenGame);
    app.use('/api/game/minesweeper', rateLimit(GAME_LIMIT), minesweeperRouter);
    app.use('/api/game/sudoku', rateLimit(GAME_LIMIT), sudokuRouter);
    app.use('/api/game/wordle', rateLimit(GAME_LIMIT), wordleRouter);
    app.use('/api/game/memory', rateLimit(GAME_LIMIT), memoryRouter);
    app.use('/api/game/fastfinger', rateLimit(GAME_LIMIT), fastfingerRouter);
    app.use('/api/game/snake', rateLimit(GAME_LIMIT), snakeRouter);
    // Giới hạn theo tài khoản, và chỉ người có vai trò quản trị mới vào được.
    app.use('/api/admin', adminRouter);
    app.use(rateLimit(API_LIMIT));

    app.use('/api/auth', iamRouter);
    app.use('/api/user', userRouter);
    app.use('/api/conversation', conversationRouter);
    app.use('/api/notification', notificationRouter);
    app.use('/api/game', gameRouter);
    app.use('/api/leaderboard', leaderboardRouter);
    app.use('/api/match', matchRouter);
    app.use('/api/report', reportRouter);
    app.use('/api/article', articleRouter);
    app.use('/api/shop', shopRouter);

    app.get('/', (req, res) => res.json({ message: 'Game Platform API is running!' }));
    app.use('/api', () => { throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy API'); });
    app.use(errorHandler);
    return app;
};
