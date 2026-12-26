import { assertReadable, findArticle, publish, remove, save, unpublish } from '../article/index.js';
import { AppError } from '../../shared/errors.js';
import { run } from './service.js';

const entry = ({ _id, title }, name = title) => ({ reason: name || 'Chưa có tiêu đề', after: { article: _id } });

/** Lưu bản nháp thì không ghi nhật ký, sửa bài đang đăng thì có vì mọi người thấy ngay. */
export const saveArticle = async (actor, id, body) => {
    const article = await findArticle(id);
    if (article.status === 'draft') return save(article, body);
    return run(actor, 'edit_article', null, entry(article, body.title), () => save(article, body));
};

export const publishArticle = async (actor, id, { revision }) => {
    const article = await findArticle(id);
    if (article.status === 'published') throw new AppError(409, 'CONFLICT', 'Bài này đang đăng rồi');
    assertReadable(article);
    await run(actor, 'publish_article', null, entry(article), () => publish(article, revision));
};

export const unpublishArticle = async (actor, id, { revision }) => {
    const article = await findArticle(id);
    if (article.status === 'draft') throw new AppError(409, 'CONFLICT', 'Bài này chưa đăng');
    await run(actor, 'unpublish_article', null, entry(article), () => unpublish(article, revision));
};

export const deleteArticle = async (actor, id, { revision }) => {
    const article = await findArticle(id);
    if (article.status === 'published') throw new AppError(409, 'CONFLICT', 'Hãy gỡ bài xuống trước khi xóa');
    await run(actor, 'delete_article', null, entry(article), () => remove(article, revision));
};
