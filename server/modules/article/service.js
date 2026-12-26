import Article from '../../models/article.js';
import ArticleImage from '../../models/articleImage.js';
import mediaService from '../../services/mediaService.js';
import { AppError } from '../../shared/errors.js';
import { startTicker } from '../../shared/ticker.js';
import { blockText } from './schemas.js';

const IMAGE = 'url width height';
const EXCERPT = 200;
const PAGE = 20;
const DAY_MS = 24 * 60 * 60 * 1000;
// Đủ lâu để ảnh vừa tải lên trong lúc đang soạn không bị xóa trước khi lưu
const ORPHAN_MS = 7 * DAY_MS;

const notFound = () => new AppError(404, 'NOT_FOUND', 'Không tìm thấy bài viết');
const conflict = (message) => new AppError(409, 'CONFLICT', message);

const imagesOf = ({ cover, blocks }) => [...new Set([cover, ...blocks.map(({ image }) => image)].filter(Boolean).map((id) => String(id).toLowerCase()))];

/** Mã ảnh nào không phải ảnh đã tải lên cho bài viết thì từ chối. */
const withImages = async (body) => {
    const images = imagesOf(body);
    if (await ArticleImage.countDocuments({ _id: { $in: images } }) !== images.length) {
        throw new AppError(400, 'VALIDATION', 'Có ảnh không còn trên hệ thống. Hãy xóa ảnh đó khỏi bài và tải lại.');
    }
    return { ...body, images };
};

/** Thay mã ảnh bằng ảnh thật để hiển thị. */
const expand = async (article) => {
    const images = await ArticleImage.find({ _id: { $in: article.images } }).select(IMAGE).lean();
    const byId = new Map(images.map((image) => [String(image._id), image]));
    const find = (id) => byId.get(String(id).toLowerCase()) ?? null;
    const { images: _, ...rest } = article;
    return {
        ...rest,
        cover: article.cover && find(article.cover),
        blocks: article.blocks.map((block) => (block.type === 'image' ? { ...block, image: find(block.image) } : block)).filter(({ type, image }) => type !== 'image' || image),
    };
};

const excerptOf = ({ summary, blocks }) => {
    if (summary) return summary;
    const text = blocks.filter(({ type }) => type === 'p').map(blockText).join(' ').replace(/\s+/g, ' ').trim();
    return text.length > EXCERPT ? `${text.slice(0, EXCERPT).replace(/\s+\S*$/, '')}…` : text;
};

// --- Người đọc: chỉ thấy bài đang đăng ---
export const listPublished = async ({ before, limit }) => {
    const [time, id] = before?.split('-') ?? [];
    const after = before && { $or: [{ publishedAt: { $lt: new Date(Number(time)) } }, { publishedAt: new Date(Number(time)), _id: { $lt: id } }] };
    const rows = await Article.find({ status: 'published', ...after }).sort({ publishedAt: -1, _id: -1 }).limit(limit + 1)
        .populate('cover', IMAGE).lean();
    const page = rows.slice(0, limit);
    // Không có ảnh bìa thì lấy ảnh đầu tiên trong bài
    const firstOf = ({ cover, blocks }) => (cover ? null : blocks.find(({ type }) => type === 'image')?.image);
    const spare = new Map((await ArticleImage.find({ _id: { $in: page.map(firstOf).filter(Boolean) } }).select(IMAGE).lean()).map((image) => [String(image._id), image]));
    const last = page.at(-1);
    return {
        articles: page.map((article) => ({
            _id: article._id,
            title: article.title,
            excerpt: excerptOf(article),
            cover: article.cover ?? spare.get(String(firstOf(article)).toLowerCase()) ?? null,
            publishedAt: article.publishedAt,
        })),
        next: rows.length > limit ? `${last.publishedAt.getTime()}-${last._id}` : null,
    };
};

export const readPublished = async (id) => {
    const article = await Article.findOne({ _id: id, status: 'published' })
        .select('title summary cover blocks images publishedAt author').populate('author', 'username avatar').lean();
    if (!article) throw notFound();
    return expand(article);
};

// --- Người viết ---
export const listAll = async ({ status, before }) => {
    const filter = status ? { status } : {};
    const [rows, total] = await Promise.all([
        Article.find({ ...filter, ...(before && { _id: { $lt: before } }) }).sort({ _id: -1 }).limit(PAGE + 1)
            .select('title status publishedAt updatedAt author').populate('author', 'username').lean(),
        Article.countDocuments(filter),
    ]);
    return { articles: rows.slice(0, PAGE), hasMore: rows.length > PAGE, total };
};

export const readAny = async (id) => {
    const article = await Article.findById(id).populate('author', 'username avatar').lean();
    if (!article) throw notFound();
    return expand(article);
};

export const createDraft = async (author, body) => (await Article.create({ ...await withImages(body), author }))._id;

/** Bài đang đăng phải luôn đủ để đọc, kể cả khi sửa. */
export const assertReadable = ({ title, blocks }) => {
    if (title.length < 5) throw new AppError(400, 'VALIDATION', 'Tiêu đề phải có ít nhất 5 ký tự', { field: 'title' });
    if (!blocks.some((block) => blockText(block).trim() || block.type === 'image')) throw new AppError(400, 'VALIDATION', 'Bài viết chưa có nội dung', { field: 'blocks' });
};

/** Chỉ ghi khi bài vẫn đúng như lúc người viết mở ra. */
const change = async (id, revision, condition, update) => {
    const { matchedCount } = await Article.updateOne({ _id: id, revision, ...condition }, { ...update, $inc: { revision: 1 } });
    if (matchedCount) return;
    if (!await Article.exists({ _id: id })) throw notFound();
    throw conflict('Bài này vừa được sửa ở nơi khác. Hãy chép lại phần đang viết rồi tải lại trang.');
};

export const save = async (article, { revision, ...body }) => {
    if (article.status === 'published') assertReadable(body);
    await change(article._id, revision, { status: article.status }, { $set: await withImages(body) });
};
export const publish = (article, revision) => change(article._id, revision, { status: 'draft' }, { $set: { status: 'published', publishedAt: article.publishedAt ?? new Date() } });
export const unpublish = (article, revision) => change(article._id, revision, { status: 'published' }, { $set: { status: 'draft' } });
export const remove = async (article, revision) => {
    const { deletedCount } = await Article.deleteOne({ _id: article._id, revision, status: 'draft' });
    if (!deletedCount) throw conflict('Bài này vừa được sửa ở nơi khác. Hãy tải lại trang.');
};
export const findArticle = async (id) => {
    const article = await Article.findById(id).select('title blocks status publishedAt').lean();
    if (!article) throw notFound();
    return article;
};

export const addImage = async (by, file) => {
    const { _id, url, width, height } = await ArticleImage.create({ ...await mediaService.uploadArticleImage(file), by });
    return { _id, url, width, height };
};

/** Xóa ảnh không còn nằm trong bài nào. Xóa file trước: lỡ hỏng giữa chừng thì lần sau còn biết mà xóa tiếp. */
export const sweepImages = async (now = Date.now()) => {
    let count = 0;
    for await (const image of ArticleImage.find({ createdAt: { $lt: new Date(now - ORPHAN_MS) } }).lean().cursor()) {
        if (await Article.exists({ images: image._id })) continue;
        await mediaService.destroy(image.publicId);
        await ArticleImage.deleteOne({ _id: image._id });
        count += 1;
    }
    return count;
};
export const startImageSweeper = () => startTicker('article-images', 6 * 60 * 60 * 1000, () => sweepImages());
