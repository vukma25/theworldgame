import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { CircularProgress } from '@mui/material';
import CodeForm from '../../features/auth/components/CodeForm';
import PasswordField from '../../features/auth/components/PasswordField';
import SocialButtons from '../../features/auth/components/SocialButtons';
import { authApi, errorCode, errorMessage } from '../../features/auth/authApi';
import { startSession } from '../../features/auth/session';
import { takeReturnTo } from '../../features/auth/returnTo';
import '../../assets/styles/AuthPage.css';

const FORMS = {
    '/login': { title: 'Chào mừng trở lại', intro: 'Đăng nhập để tiếp tục cuộc chơi của bạn.', submit: 'Đăng nhập' },
    '/register': { title: 'Tạo tài khoản', intro: 'Tham gia cộng đồng và lưu lại hành trình chơi game của bạn.', submit: 'Đăng ký' },
    '/forgot-password': { title: 'Quên mật khẩu', intro: 'Nhập email của bạn để nhận mã xác thực.', submit: 'Gửi mã' },
};

const STAGES = {
    email_otp: { title: 'Xác minh email', intro: 'Thêm một bước để chắc chắn đó là bạn.' },
    totp: { title: 'Xác thực hai lớp', intro: 'Tài khoản này được bảo vệ bằng ứng dụng xác thực.' },
    new_password: { title: 'Đặt mật khẩu mới', intro: 'Mọi thiết bị sẽ bị đăng xuất sau khi đổi mật khẩu.', submit: 'Đổi mật khẩu' },
};

const OAUTH_ERRORS = {
    ACCOUNT_BANNED: 'Tài khoản của bạn đã bị khóa.',
    OAUTH_UNAVAILABLE: 'Phương thức đăng nhập này chưa được cấu hình.',
    MAIL_FAILED: 'Không gửi được email xác thực. Vui lòng thử lại sau.',
    RATE_LIMITED: 'Bạn thao tác quá nhiều lần. Vui lòng thử lại sau.',
};

// Luồng trên server không còn, phải làm lại từ đầu.
const FLOW_ENDED = ['FLOW_EXPIRED', 'TOO_MANY_ATTEMPTS'];

export default function AuthPage() {
    const { pathname } = useLocation();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const { status } = useSelector((state) => state.auth);

    // undefined: đang hỏi server xem có luồng nào dở không; null: không có
    const [flow, setFlow] = useState(undefined);
    const [form, setForm] = useState({ username: '', email: '', password: '' });
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState('');
    const oauthError = searchParams.get('error');
    const [error, setError] = useState(oauthError ? OAUTH_ERRORS[oauthError] ?? 'Đăng nhập không thành công. Vui lòng thử lại.' : '');

    const field = (name) => (value) => setForm((current) => ({ ...current, [name]: value }));

    useEffect(() => {
        let active = true;
        authApi.getFlow()
            .then((result) => result.flow ?? null)
            .catch(() => null)
            // Đổi email thuộc về trang Cài đặt, không phải trang này.
            .then((next) => active && setFlow(next?.purpose === 'email_change' ? null : next));
        return () => { active = false; };
    }, []);

    useEffect(() => {
        if (status === 'authenticated') navigate(takeReturnTo(), { replace: true });
        // Quay về từ Google/Facebook nhưng không còn bước nào dở.
        else if (pathname === '/auth/callback' && status === 'anonymous' && flow === null) navigate('/login', { replace: true });
    }, [status, flow, pathname, navigate]);

    function apply(result) {
        if (result.status === 'authenticated') startSession(result);
        else setFlow(result.flow ?? null);
    }

    function fail(failure) {
        if (FLOW_ENDED.includes(errorCode(failure))) setFlow(null);
        setError(errorMessage(failure));
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setBusy(true);
        setError('');
        setNotice('');
        try {
            const { username, email, password } = form;
            if (flow?.stage === 'new_password') {
                await authApi.resetPassword(password);
                setFlow(null);
                setNotice('Đã đổi mật khẩu. Hãy đăng nhập bằng mật khẩu mới.');
                navigate('/login', { replace: true });
            } else if (pathname === '/register') {
                apply(await authApi.register({ username, email, password }));
            } else if (pathname === '/forgot-password') {
                apply(await authApi.forgotPassword(email));
            } else {
                apply(await authApi.login({ email, password }));
            }
            setForm((current) => ({ ...current, password: '' }));
        } catch (failure) {
            fail(failure);
        } finally {
            setBusy(false);
        }
    }

    async function verifyCode(code) {
        setError('');
        try {
            apply(await authApi.verifyFlow(code));
        } catch (failure) {
            // Còn lượt thử thì CodeForm tự hiện lỗi tại chỗ.
            if (!FLOW_ENDED.includes(errorCode(failure))) throw failure;
            fail(failure);
        }
    }

    async function cancel() {
        await authApi.cancelFlow().catch(() => null);
        setFlow(null);
        setError('');
    }

    function switchForm() {
        setError('');
        setNotice('');
        setForm((current) => ({ ...current, password: '' }));
    }

    const loading = flow === undefined || status !== 'anonymous' || (pathname === '/auth/callback' && !flow);
    const view = (flow ? STAGES[flow.stage] : FORMS[pathname]) ?? FORMS['/login'];
    const isCodeStage = ['email_otp', 'totp'].includes(flow?.stage);
    const showUsername = !flow && pathname === '/register';
    const showEmail = !flow;
    const showPassword = flow ? flow.stage === 'new_password' : pathname !== '/forgot-password';

    return (
        <main className="auth-page">
            <section className="auth-page__panel" aria-labelledby="auth-title" aria-busy={loading}>

                {loading ? (
                    <div className="auth-page__loading"><CircularProgress /></div>
                ) : (
                    <>
                        <div className="auth-page__intro">
                            <h1 id="auth-title">{view.title}</h1>
                            <p>{view.intro}</p>
                        </div>

                        {error && <p className="auth-page__error auth-page__error--top" role="alert">{error}</p>}
                        {notice && <p className="auth-page__notice" role="status">{notice}</p>}

                        {isCodeStage ? (
                            <CodeForm
                                key={`${flow.purpose}:${flow.stage}`}
                                flow={flow}
                                onSubmit={verifyCode}
                                onResend={flow.stage === 'email_otp' ? authApi.resendFlow : undefined}
                                onCancel={cancel}
                            />
                        ) : (
                            <>
                                {!flow && pathname !== '/forgot-password' && <SocialButtons />}

                                <form className="auth-page__form" onSubmit={handleSubmit}>
                                    {showUsername && (
                                        <label>
                                            Tên người dùng
                                            <input
                                                value={form.username}
                                                onChange={(event) => field('username')(event.target.value)}
                                                autoComplete="nickname"
                                                minLength={2}
                                                maxLength={30}
                                                required
                                            />
                                        </label>
                                    )}
                                    {showEmail && (
                                        <label>
                                            Email
                                            <input
                                                type="email"
                                                value={form.email}
                                                onChange={(event) => field('email')(event.target.value)}
                                                autoComplete="email"
                                                required
                                            />
                                        </label>
                                    )}
                                    {showPassword && (
                                        <PasswordField
                                            label={flow ? 'Mật khẩu mới' : 'Mật khẩu'}
                                            value={form.password}
                                            onChange={field('password')}
                                            isNew={Boolean(flow) || pathname === '/register'}
                                        />
                                    )}

                                    <button className="auth-page__submit" type="submit" disabled={busy}>
                                        {busy ? <CircularProgress size={22} color="inherit" /> : view.submit}
                                    </button>
                                </form>

                                {flow ? (
                                    <div className="auth-page__links"><button type="button" onClick={cancel}>Hủy</button></div>
                                ) : (
                                    <p className="auth-page__switch">
                                        {pathname === '/login' && (
                                            <Link className="auth-page__forgot" to="/forgot-password" onClick={switchForm}>Quên mật khẩu?</Link>
                                        )}
                                        {pathname === '/login' ? 'Chưa có tài khoản? ' : 'Đã có tài khoản? '}
                                        <Link to={pathname === '/login' ? '/register' : '/login'} onClick={switchForm}>
                                            {pathname === '/login' ? 'Đăng ký' : 'Đăng nhập'}
                                        </Link>
                                    </p>
                                )}
                            </>
                        )}
                    </>
                )}
            </section>
        </main>
    );
}
