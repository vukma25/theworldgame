import express from 'express';
import { AppError } from '../../shared/errors.js';
import { objectId } from '../../shared/chatSchema.js';
import { originGuard } from '../../shared/originGuard.js';
import { byUser, rateLimit } from '../../shared/rateLimit.js';
import { validate } from '../../shared/validate.js';
import { addImage, createDraft, listAll, manageQuery, readAny, revisionSchema, saveSchema, updateSchema } from '../article/index.js';
import { uploadImage } from '../../middleware/multer.js';
import { requireAuth, requireRole } from '../iam/index.js';
import { listAudit } from './audit.js';
import { deleteArticle, publishArticle, saveArticle, unpublishArticle } from './articles.js';
import { ADMIN_LIMIT, IMAGE_LIMIT, PERMISSIONS, STAFF, can } from './constants.js';
import { queries, schemas } from './schemas.js';
import { getOverview } from './overview.js';
import { closeReport, countOpen, getReport, listReports } from './reports.js';
import { listBoards, listResults, resetRating, restoreResults, voidResults } from './scores.js';
import { changeRole, lift, revokeSessions, sanction } from './service.js';
import { announce, changeTheme, closeGame, endAnnouncement, getSiteAdmin, openGame } from './site.js';
import { lock, requireUnlocked, unlock, unlockedFor } from './unlock.js';
import { getUser, listUsers } from './users.js';

const router = express.Router();

const parse = (schema, input) => {
    const { success, data } = schema.safeParse(input);
    if (!success) throw new AppError(400, 'VALIDATION', 'Bộ lọc không hợp lệ');
    return data;
};
const actorOf = (req) => ({ user: req.user, ip: req.ip?.replace(/^::ffff:/, '') ?? null });

router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
});
router.use(originGuard, requireAuth, rateLimit({ ...ADMIN_LIMIT, by: byUser }), requireRole(...STAFF));

// --- Vào trang quản trị ---
router.get('/me', async (req, res) => {
    const { role, security } = req.user;
    res.json({
        role,
        permissions: Object.keys(PERMISSIONS).filter((permission) => can(role, permission)),
        totpEnabled: Boolean(security.totpEnabled),
        unlockedFor: security.totpEnabled ? await unlockedFor(req.sessionId) : 0,
    });
});
router.post('/unlock', validate(schemas.unlock), async (req, res) => {
    res.json({ unlockedFor: await unlock({ user: req.user, sessionId: req.sessionId, code: req.body.code }) });
});
router.post('/lock', async (req, res) => {
    await lock(req.sessionId);
    res.json({ unlockedFor: 0 });
});

router.use(requireUnlocked);

// --- Tổng quan ---
router.get('/overview', async (req, res) => { res.json(await getOverview(req.user)); });

// --- Người dùng ---
router.param('id', (req, res, next, id) => {
    parse(objectId, id);
    next();
});
router.get('/users', async (req, res) => { res.json(await listUsers(req.user, parse(queries.users, req.query))); });
router.get('/users/:id', async (req, res) => { res.json(await getUser(req.user, req.params.id)); });

/** Thao tác xong thì trả luôn hồ sơ mới để giao diện khỏi tải lại. */
const act = (work) => async (req, res) => {
    await work(actorOf(req), req.params.id, req.body);
    res.json(await getUser(req.user, req.params.id));
};
router.post('/users/:id/sanction', validate(schemas.sanction), act(sanction));
router.post('/users/:id/lift', validate(schemas.lift), act(lift));
router.post('/users/:id/sessions/revoke', validate(schemas.reason), act(revokeSessions));
router.post('/users/:id/role', validate(schemas.role), act(changeRole));

// --- Thành tích ---
const actOnScores = (work) => async (req, res) => {
    await work(actorOf(req), req.params.id, req.body);
    res.json(await listBoards(req.user, req.params.id));
};
router.get('/users/:id/boards', async (req, res) => { res.json(await listBoards(req.user, req.params.id)); });
router.get('/users/:id/results', async (req, res) => { res.json(await listResults(req.params.id, parse(queries.results, req.query))); });
router.post('/users/:id/results/void', validate(schemas.voidResults), actOnScores(voidResults));
router.post('/users/:id/results/restore', validate(schemas.restoreResults), actOnScores(restoreResults));
router.post('/users/:id/rating/reset', validate(schemas.resetRating), actOnScores(resetRating));

// --- Báo cáo vi phạm ---
router.get('/reports', async (req, res) => { res.json(await listReports(req.user, parse(queries.reports, req.query))); });
router.get('/reports/count', async (req, res) => { res.json({ open: await countOpen(req.user) }); });
router.get('/reports/:id', async (req, res) => { res.json(await getReport(req.user, req.params.id)); });
router.post('/reports/:id/close', validate(schemas.closeReport), async (req, res) => {
    await closeReport(actorOf(req), req.params.id, req.body);
    res.json(await getReport(req.user, req.params.id));
});

// --- Thông báo chung, bật tắt game ---
const actOnSite = (work) => async (req, res) => {
    await work(req);
    res.json(await getSiteAdmin());
};
router.use('/site', requireRole('admin'));
router.get('/site', async (req, res) => { res.json(await getSiteAdmin()); });
router.post('/site/announcements', validate(schemas.announce), actOnSite((req) => announce(actorOf(req), req.body)));
router.post('/site/announcements/:id/end', actOnSite((req) => endAnnouncement(actorOf(req), req.params.id)));
router.post('/site/theme', validate(schemas.theme), actOnSite((req) => changeTheme(actorOf(req), req.body)));
router.post('/site/games/:game/close', validate(schemas.closeGame), actOnSite((req) => closeGame(actorOf(req), req.params.game, req.body)));
router.post('/site/games/:game/open', validate(schemas.reason), actOnSite((req) => openGame(actorOf(req), req.params.game, req.body)));

// --- Bài viết ---
const actOnArticle = (work) => async (req, res) => {
    await work(actorOf(req), req.params.id, req.body);
    res.json(await readAny(req.params.id));
};
router.use('/articles', requireRole('admin'));
router.get('/articles', async (req, res) => { res.json(await listAll(parse(manageQuery, req.query))); });
router.post('/articles', validate(saveSchema), async (req, res) => { res.status(201).json(await readAny(await createDraft(req.user._id, req.body))); });
router.post('/articles/images', rateLimit({ ...IMAGE_LIMIT, by: byUser }), uploadImage('file'), async (req, res) => {
    if (!req.file) throw new AppError(400, 'VALIDATION', 'Hãy chọn một ảnh');
    res.status(201).json(await addImage(req.user._id, req.file));
});
router.get('/articles/:id', async (req, res) => { res.json(await readAny(req.params.id)); });
router.post('/articles/:id', validate(updateSchema), actOnArticle(saveArticle));
router.post('/articles/:id/publish', validate(revisionSchema), actOnArticle(publishArticle));
router.post('/articles/:id/unpublish', validate(revisionSchema), actOnArticle(unpublishArticle));
router.post('/articles/:id/delete', validate(revisionSchema), async (req, res) => {
    await deleteArticle(actorOf(req), req.params.id, req.body);
    res.json({ deleted: true });
});

// --- Nhật ký: chỉ đọc ---
router.get('/audit', requireRole('admin'), async (req, res) => { res.json(await listAudit(parse(queries.audit, req.query))); });

export default router;
