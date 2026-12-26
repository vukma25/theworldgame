import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import {
    Alert, Box, Button, Chip, CircularProgress, Dialog, DialogContent, DialogTitle, Divider, Paper, Stack, Typography,
} from '@mui/material';
import CodeForm from '../../features/auth/components/CodeForm';
import PasswordField from '../../features/auth/components/PasswordField';
import { authApi, errorCode, errorMessage, providerUrl } from '../../features/auth/authApi';
import { useStepUp } from '../../features/auth/useStepUp';
import { fetchUser } from '../../redux/features/auth';
import BlockedPeople from './BlockedPeople';
import '../../assets/styles/AuthPage.css';

const PROVIDERS = { google: 'Google', facebook: 'Facebook' };

const LINK_ERRORS = {
    PROVIDER_TAKEN: 'Tài khoản Google/Facebook này đã thuộc về một người dùng khác.',
    ALREADY_LINKED: 'Tài khoản của bạn đã liên kết với nhà cung cấp này.',
    LINK_EXPIRED: 'Yêu cầu liên kết đã hết hạn. Vui lòng thử lại.',
    OAUTH_UNAVAILABLE: 'Phương thức đăng nhập này chưa được cấu hình.',
};

/** Kết quả khi quay về từ Google/Facebook nằm trên URL. */
const linkResult = (params) => {
    const linked = PROVIDERS[params.get('linked')];
    if (linked) return { severity: 'success', text: `Đã liên kết ${linked}. Từ giờ bạn có thể đăng nhập bằng ${linked}.` };
    const error = params.get('linkError');
    return error && { severity: 'error', text: LINK_ERRORS[error] ?? 'Liên kết không thành công. Vui lòng thử lại.' };
};

function Row({ title, description, status, children }) {
    return (
        <Box sx={{ py: 2 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="space-between" alignItems={{ sm: 'center' }}>
                <Box sx={{ minWidth: 0 }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                        <Typography component="h2" fontWeight={600}>{title}</Typography>
                        {status}
                    </Stack>
                    <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{description}</Typography>
                </Box>
                <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>{children}</Stack>
            </Stack>
        </Box>
    );
}

function Modal({ title, onClose, children }) {
    return (
        <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
            <DialogTitle>{title}</DialogTitle>
            <DialogContent>{children}</DialogContent>
        </Dialog>
    );
}

/** Form một nút gửi trong hộp thoại, tự lo trạng thái chờ và lỗi. */
function DialogForm({ submit, onSubmit, children }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    async function handleSubmit(event) {
        event.preventDefault();
        setBusy(true);
        setError('');
        try {
            await onSubmit();
        } catch (failure) {
            setError(errorMessage(failure));
        } finally {
            setBusy(false);
        }
    }

    return (
        <form className="auth-page__form" onSubmit={handleSubmit}>
            {children}
            {error && <p className="auth-page__error" role="alert">{error}</p>}
            <button className="auth-page__submit" type="submit" disabled={busy}>
                {busy ? <CircularProgress size={22} color="inherit" /> : submit}
            </button>
        </form>
    );
}

function BackupCodes({ codes, onClose }) {
    return (
        <Dialog open maxWidth="xs" fullWidth>
            <DialogTitle>Lưu mã dự phòng</DialogTitle>
            <DialogContent>
                <Alert severity="warning" sx={{ mb: 2 }}>
                    Đây là lần duy nhất các mã này được hiển thị. Hãy cất ở nơi an toàn, mỗi mã dùng được một lần khi bạn mất điện thoại.
                </Alert>
                <Box component="ul" className="auth-page__backup">
                    {codes.map((code) => <li key={code}>{code}</li>)}
                </Box>
                <Stack direction="row" spacing={1} justifyContent="flex-end">
                    <Button onClick={() => navigator.clipboard.writeText(codes.join('\n'))}>Sao chép</Button>
                    <Button variant="contained" onClick={onClose}>Tôi đã lưu</Button>
                </Stack>
            </DialogContent>
        </Dialog>
    );
}

export default function Settings() {
    const dispatch = useDispatch();
    const { withStepUp, stepUpDialog } = useStepUp();
    const blockedCount = useSelector((state) => state.auth.user?.blackList?.length ?? 0);
    const [security, setSecurity] = useState(null);
    // { type: 'password' | 'email' | 'email-code' | 'totp' | 'backup' | 'blocked', ... }
    const [dialog, setDialog] = useState(null);
    const [searchParams, setSearchParams] = useSearchParams();
    const [message, setMessage] = useState(() => linkResult(searchParams));
    const [form, setForm] = useState({ currentPassword: '', password: '', email: '' });

    const field = (name) => (value) => setForm((current) => ({ ...current, [name]: value }));

    const reload = useCallback(async () => {
        try {
            setSecurity(await authApi.getSecurity());
        } catch (error) {
            setMessage({ severity: 'error', text: errorMessage(error) });
        }
    }, []);

    // Thông báo đã nằm trong state; bỏ khỏi URL để tải lại trang không hiện lại.
    useEffect(() => {
        if (searchParams.has('linked') || searchParams.has('linkError')) setSearchParams({}, { replace: true });
    }, [searchParams, setSearchParams]);

    useEffect(() => {
        reload();
        // Đang đổi email dở mà đóng trình duyệt: mở lại đúng bước nhập mã.
        authApi.getFlow()
            .then(({ flow }) => flow?.purpose === 'email_change' && setDialog({ type: 'email-code', flow }))
            .catch(() => null);
    }, [reload]);

    function open(type) {
        setForm({ currentPassword: '', password: '', email: '' });
        setMessage(null);
        setDialog({ type });
    }

    function finish(text) {
        setDialog(null);
        setMessage({ severity: 'success', text });
        reload();
        dispatch(fetchUser());
    }

    /** Thao tác chạy thẳng từ nút bấm, lỗi hiện ở đầu trang. */
    const run = (task) => async () => {
        setMessage(null);
        try {
            await task();
        } catch (error) {
            setMessage({ severity: 'error', text: errorMessage(error) });
        }
    };

    const startTotp = run(async () => {
        const setup = await withStepUp('totp:setup', authApi.setupTotp);
        if (setup) setDialog({ type: 'totp', setup });
    });

    const disableTotp = run(async () => {
        if (await withStepUp('totp:disable', authApi.disableTotp)) finish('Đã tắt TOTP. Từ giờ bạn sẽ nhận mã qua email.');
    });

    const renewCodes = run(async () => {
        const result = await withStepUp('totp:backup-codes', authApi.renewBackupCodes);
        if (result) setDialog({ type: 'backup', codes: result.backupCodes });
    });

    const link = (provider) => run(async () => {
        if (await withStepUp('oauth:link', () => authApi.allowLink(provider))) {
            window.location.assign(`${providerUrl(provider)}?link=1`);
        }
    });

    async function changePassword() {
        const { currentPassword, password } = form;
        const body = security.hasPassword ? { currentPassword, password } : { password };
        if (await withStepUp('password:change', () => authApi.changePassword(body))) {
            finish('Đã đổi mật khẩu. Các thiết bị khác đã bị đăng xuất.');
        }
    }

    async function changeEmail() {
        const result = await withStepUp('email:change', () => authApi.changeEmail(form.email));
        if (result) setDialog({ type: 'email-code', flow: result.flow });
    }

    async function confirmEmail(code) {
        try {
            const { email } = await authApi.confirmEmail(code);
            finish(`Email đăng nhập của bạn là ${email}.`);
        } catch (error) {
            if (!['FLOW_EXPIRED', 'TOO_MANY_ATTEMPTS', 'EMAIL_TAKEN', 'FLOW_MISMATCH'].includes(errorCode(error))) throw error;
            setDialog(null);
            setMessage({ severity: 'error', text: errorMessage(error) });
        }
    }

    async function cancelEmail() {
        await authApi.cancelFlow().catch(() => null);
        setDialog(null);
    }

    const hasEmail = Boolean(security?.email);
    const linked = [security?.googleLinked && 'Google', security?.facebookLinked && 'Facebook'].filter(Boolean).join(', ');

    return (
        <main className="app-page app-page--narrow">
            {message && <Alert severity={message.severity} sx={{ mb: 2 }}>{message.text}</Alert>}

            <Paper elevation={0} className="app-card" sx={{ display: 'flow-root', px: { xs: 2, sm: 3 } }}>
                {!security ? <Box sx={{ py: 6, textAlign: 'center' }}><CircularProgress /></Box> : (
                    <>
                        {!hasEmail && (
                            <Alert severity="warning" sx={{ mt: 3 }}>
                                Tài khoản chưa có email. Nếu mất quyền vào {linked || 'mạng xã hội'}, bạn sẽ không lấy lại được tài khoản. Thêm email để khôi phục tài khoản, tạo mật khẩu và bật TOTP.
                            </Alert>
                        )}
                        <Row title="Email đăng nhập" description={security.email ?? 'Chưa có email.'}>
                            <Button variant={hasEmail ? 'outlined' : 'contained'} onClick={() => open('email')}>{hasEmail ? 'Đổi email' : 'Thêm email'}</Button>
                        </Row>
                        <Divider />
                        <Row
                            title="Mật khẩu"
                            description={security.hasPassword ? 'Dùng để đăng nhập bằng email.' : `Bạn đang đăng nhập bằng ${linked || 'mạng xã hội'} và chưa có mật khẩu.`}
                        >
                            <Button variant="outlined" disabled={!hasEmail} onClick={() => open('password')}>{security.hasPassword ? 'Đổi mật khẩu' : 'Tạo mật khẩu'}</Button>
                        </Row>
                        <Divider />
                        <Row
                            title="Xác thực hai lớp (TOTP)"
                            status={<Chip size="small" color={security.totpEnabled ? 'success' : 'default'} label={security.totpEnabled ? 'Đang bật' : 'Đang tắt'} />}
                            description={security.totpEnabled
                                ? `Mã xác thực lấy từ ứng dụng của bạn. Còn ${security.backupCodesLeft} mã dự phòng.`
                                : `${hasEmail ? 'Bạn đang nhận mã xác thực qua email. ' : ''}Bật TOTP để dùng ứng dụng xác thực, an toàn hơn.`}
                        >
                            {security.totpEnabled ? (
                                <>
                                    <Button onClick={renewCodes}>Mã dự phòng mới</Button>
                                    <Button variant="outlined" color="error" onClick={disableTotp}>Tắt</Button>
                                </>
                            ) : <Button variant="contained" disabled={!hasEmail} onClick={startTotp}>Bật TOTP</Button>}
                        </Row>
                        <Divider />
                        <Row title="Tài khoản liên kết" description={linked || 'Chưa liên kết Google hay Facebook.'}>
                            {Object.entries(PROVIDERS).filter(([id]) => !security[`${id}Linked`]).map(([id, name]) => (
                                <Button key={id} variant="outlined" onClick={link(id)}>Liên kết {name}</Button>
                            ))}
                        </Row>
                        <Divider />
                        <Row title="Người đã chặn" description={blockedCount ? `Bạn đang chặn ${blockedCount} người.` : 'Bạn chưa chặn ai.'}>
                            <Button variant="outlined" onClick={() => open('blocked')}>Xem danh sách</Button>
                        </Row>
                    </>
                )}
            </Paper>

            {dialog?.type === 'password' && (
                <Modal title={security.hasPassword ? 'Đổi mật khẩu' : 'Tạo mật khẩu'} onClose={() => setDialog(null)}>
                    <DialogForm submit="Tiếp tục" onSubmit={changePassword}>
                        {security.hasPassword && (
                            <PasswordField label="Mật khẩu hiện tại" value={form.currentPassword} onChange={field('currentPassword')} />
                        )}
                        <PasswordField label="Mật khẩu mới" value={form.password} onChange={field('password')} isNew />
                    </DialogForm>
                </Modal>
            )}
            {dialog?.type === 'email' && (
                <Modal title={hasEmail ? 'Đổi email' : 'Thêm email'} onClose={() => setDialog(null)}>
                    <DialogForm submit="Tiếp tục" onSubmit={changeEmail}>
                        <label>
                            {hasEmail ? 'Email mới' : 'Email'}
                            <input type="email" value={form.email} onChange={(event) => field('email')(event.target.value)} autoComplete="email" required />
                        </label>
                    </DialogForm>
                </Modal>
            )}
            {dialog?.type === 'email-code' && (
                <Modal title="Xác minh email mới" onClose={cancelEmail}>
                    <CodeForm flow={dialog.flow} onSubmit={confirmEmail} onResend={authApi.resendFlow} onCancel={cancelEmail} />
                </Modal>
            )}
            {dialog?.type === 'totp' && (
                <Modal title="Bật TOTP" onClose={() => setDialog(null)}>
                    <Typography>Quét mã QR bằng Google Authenticator, Microsoft Authenticator hoặc ứng dụng tương tự.</Typography>
                    <Box sx={{ textAlign: 'center', my: 2 }}>
                        <img src={dialog.setup.qrCode} alt="Mã QR để thêm tài khoản vào ứng dụng xác thực" width={180} height={180} />
                        <Typography variant="body2" color="text.secondary">Không quét được? Nhập khóa này:</Typography>
                        <Box component="code" sx={{ overflowWrap: 'anywhere' }}>{dialog.setup.secret}</Box>
                    </Box>
                    <CodeForm
                        flow={{ stage: 'totp' }}
                        allowBackup={false}
                        submitLabel="Kích hoạt"
                        onSubmit={async (code) => {
                            const { backupCodes } = await authApi.enableTotp(code);
                            setDialog({ type: 'backup', codes: backupCodes });
                        }}
                        onCancel={() => setDialog(null)}
                    />
                </Modal>
            )}
            {dialog?.type === 'backup' && <BackupCodes codes={dialog.codes} onClose={() => finish('Đã lưu cài đặt xác thực hai lớp.')} />}
            {dialog?.type === 'blocked' && <BlockedPeople onClose={() => setDialog(null)} />}
            {stepUpDialog}
        </main>
    );
}
