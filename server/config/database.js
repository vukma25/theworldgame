import mongoose from 'mongoose';
import dns from 'dns';

export const configureDns = () => {
    if (process.env.NODE_ENV !== 'production') dns.setServers(['8.8.8.8', '8.8.4.4']);
};

/** Lỗi kết nối được ném ra để server không khởi động khi chưa có database. */
const connectDB = async (uri) => {
    configureDns();
    await mongoose.connect(uri, { family: 4 });
};

export default connectDB;
