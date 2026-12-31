import mongoose from 'mongoose';

/** Giao diện ngày lễ đang bật cho cả trang. Chỉ có tối đa một bản ghi, không có nghĩa là giao diện thường. */
const siteThemeSchema = new mongoose.Schema({
    _id: { type: String, default: 'current' },
    theme: { type: String, required: true },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true, collection: 'site_theme' });

export default mongoose.model('SiteTheme', siteThemeSchema);
