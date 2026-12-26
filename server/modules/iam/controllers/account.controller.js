import { clearFlowCookie, flowCookie, setFlowCookie } from '../cookies.js';
import { describeFlow } from '../respond.js';
import * as account from '../services/account.service.js';
import { getSecurityOverview } from '../services/identity.service.js';
import * as links from '../services/link.service.js';
import * as stepUp from '../services/stepUp.service.js';

const context = (req) => ({ user: req.user, sessionId: req.sessionId, ...req.body });

export const overview = async (req, res) => {
    res.json(await getSecurityOverview(req.user._id));
};

export const startStepUp = async (req, res) => {
    res.json({ status: 'challenge', flow: describeFlow(await stepUp.startStepUp(context(req))) });
};

export const resendStepUp = async (req, res) => {
    await stepUp.resendStepUp(context(req));
    res.json({ status: 'done' });
};

export const verifyStepUp = async (req, res) => {
    await stepUp.verifyStepUp(context(req));
    res.json({ status: 'done' });
};

export const setupTotp = async (req, res) => {
    res.json(await account.setupTotp(context(req)));
};

export const enableTotp = async (req, res) => {
    res.json({ backupCodes: await account.enableTotp(context(req)) });
};

export const disableTotp = async (req, res) => {
    await account.removeTotp(context(req));
    res.json({ status: 'done' });
};

export const renewBackupCodes = async (req, res) => {
    res.json({ backupCodes: await account.renewBackupCodes(context(req)) });
};

export const changePassword = async (req, res) => {
    await account.changePassword(context(req));
    res.json({ status: 'done' });
};

/** Xong bước này client mới chuyển trang sang /api/auth/{provider}?link=1 */
export const allowLink = async (req, res) => {
    await links.allowLink(context(req));
    res.json({ status: 'done' });
};

export const startEmailChange = async (req, res) => {
    const flow = await account.startEmailChange(context(req));
    setFlowCookie(res, flow);
    res.json({ status: 'challenge', flow: describeFlow(flow) });
};

export const confirmEmailChange = async (req, res) => {
    const email = await account.confirmEmailChange({ ...context(req), flowToken: flowCookie(req) });
    clearFlowCookie(res);
    res.json({ status: 'done', email });
};
