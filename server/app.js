import express from 'express';
import mongoose from 'mongoose';
import env, { getMongoUri } from './config/env.js';
import connectDB from './config/database.js';
import { configureApp } from './createApp.js';
import User from './models/user.js';
import { backfillSearchFields } from './modules/search/index.js';
import { LEGACY_FILTER } from './scripts/migrate-iam.js';
import { LEGACY_BOARD_FILTER } from './scripts/migrate-leaderboard.js';
import Leaderboard from './models/leaderboard.js';
import { verifyEmailConnection } from './services/emailService.js';
import redis from './services/redisService.js';
import Socs from './services/socketService.js';
import { app, io, server } from './socket/index.js';
import { startMatchmaker } from './modules/matchmaking/index.js';
import { startReferee } from './modules/match/index.js';
import { startImageSweeper } from './modules/article/index.js';
import { startBanReleaser } from './modules/admin/index.js';

let tickers = [];
const shutdown = async () => {
    tickers.forEach((stop) => stop());
    io.close();
    await Promise.allSettled([redis.disconnect(), mongoose.disconnect()]);
    process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

try {
    Socs.setIO(io);
    configureApp(app, express);
    await redis.connect();
    await connectDB(getMongoUri());

    if (await User.collection.findOne(LEGACY_FILTER, { projection: { _id: 1 } })) {
        throw new Error('Database còn user theo schema cũ. Chạy "npm run migrate:iam" để kiểm tra, rồi "npm run migrate:iam -- --apply".');
    }

    await User.init().catch((error) => {
        throw new Error(`Index của users chưa đúng (${error.message}). Chạy "npm run migrate:iam -- --apply".`);
    });

    if (await Leaderboard.collection.findOne(LEGACY_BOARD_FILTER, { projection: { _id: 1 } })) {
        console.warn('Còn kỷ lục dò mìn kiểu cũ, chưa hiện trên bảng xếp hạng. Chạy "npm run migrate:leaderboard" để kiểm tra, rồi "npm run migrate:leaderboard -- --apply".');
    }

    verifyEmailConnection();
    tickers = [startMatchmaker(io), startReferee(), startBanReleaser(), startImageSweeper()];
    server.listen(env.port);

    // Chỉ có việc ở lần chạy đầu sau khi thêm tính năng tìm kiếm. Lỗi ở đây không được làm sập server.
    backfillSearchFields()
        .catch((error) => console.error('Lập chỉ mục tìm kiếm lỗi:', error.message));
} catch (error) {
    console.error('Không khởi động được server:', error.message);
    process.exit(1);
}
