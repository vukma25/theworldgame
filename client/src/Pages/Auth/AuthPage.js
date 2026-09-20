import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import { CircularProgress } from '@mui/material';
import api from '../../lib/api';
import { loginUser, registerUser, clearError, verifyLoginTicket } from '../../redux/features/auth';
import '../../assets/styles/AuthPage.css';

function AuthPage() {
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const isRegister = location.pathname === '/register';
    const isCallback = location.pathname === '/auth/callback';
    const ticket = searchParams.get('ticket');
    const provider = searchParams.get('provider');
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { isLoading, error, user } = useSelector((state) => state.auth);
    const [showPassword, setShowPassword] = useState(false);
    const [otp, setOtp] = useState('');
    const [totpSetup, setTotpSetup] = useState(null);
    const [totpOtp, setTotpOtp] = useState('');
    const [totpError, setTotpError] = useState('');
    const [totpSubmitting, setTotpSubmitting] = useState(false);
    const [formData, setFormData] = useState({
        username: '',
        email: '',
        password: '',
    });

    useEffect(() => {
        dispatch(clearError());
        setShowPassword(false);
        setOtp('');
        setTotpOtp('');
        setTotpError('');
        setTotpSetup(null);
        setFormData({ username: '', email: '', password: '' });
    }, [dispatch, isRegister, isCallback]);

    useEffect(() => {
        if (!isRegister && user) {
            navigate('/', { replace: true });
        }
    }, [isRegister, navigate, user]);

    useEffect(() => {
        if (!isCallback || !ticket) {
            return;
        }

        const pendingOtp = searchParams.get('otp');
        if (pendingOtp) {
            setOtp(pendingOtp);
        }
    }, [isCallback, searchParams, ticket]);

    function handleChange(event) {
        const { name, value } = event.target;
        setFormData((current) => ({ ...current, [name]: value }));
    }

    async function handleTotpSetupSubmit(event) {
        event.preventDefault();
        if (!totpSetup?.userId || !totpOtp) return;

        setTotpError('');
        setTotpSubmitting(true);
        try {
            await api.post('/auth/totp/verify', {
                userId: totpSetup.userId,
                otp: totpOtp,
            });

            setTotpSetup(null);
            setTotpOtp('');
            navigate('/login', { replace: true });
        } catch (error) {
            const message = error.response?.data?.message || 'Mã OTP không hợp lệ';
            setTotpError(message);
        } finally {
            setTotpSubmitting(false);
        }
    }

    function handleSubmit(event) {
        event.preventDefault();

        if (isCallback && ticket) {
            dispatch(verifyLoginTicket({ ticketId: ticket, otp }))
                .unwrap()
                .then(() => navigate('/', { replace: true }))
                .catch(() => undefined);
            return;
        }

        if (isRegister) {
            dispatch(registerUser(formData))
                .unwrap()
                .then((payload) => {
                    if (payload?.totpSetup?.qrCode) {
                        setTotpSetup(payload.totpSetup);
                        return;
                    }

                    navigate('/login', { replace: true });
                });
            return;
        }

        dispatch(loginUser({ email: formData.email, password: formData.password }))
            .unwrap()
            .then((payload) => {
                if (payload?.redirectUrl) {
                    window.location.href = payload.redirectUrl;
                }
            })
            .catch(() => undefined);
    }

    return (
        <main className="auth-page">
            <section className="auth-page__panel" aria-labelledby="auth-title">
                <Link className="auth-page__brand" to="/" aria-label="Về trang chủ">
                    The World Game
                </Link>
                <div className="auth-page__intro">
                    <p className="auth-page__eyebrow">THE WORLD GAME</p>
                    <h1 id="auth-title">
                        {isCallback ? 'Xác minh đăng nhập' : (isRegister ? 'Tạo tài khoản' : 'Chào mừng trở lại')}
                    </h1>
                    <p>
                        {isCallback
                            ? `Vui lòng nhập mã OTP để hoàn tất đăng nhập${provider ? ` qua ${provider}` : ''}.`
                            : (isRegister
                                ? 'Tham gia cộng đồng và lưu lại hành trình chơi game của bạn.'
                                : 'Đăng nhập để tiếp tục cuộc chơi của bạn.')}
                    </p>
                </div>

                {totpSetup ? (
                    <form className="auth-page__form" onSubmit={handleTotpSetupSubmit}>
                        <div style={{ textAlign: 'center', marginBottom: '16px' }}>
                            <img
                                src={totpSetup.qrCode}
                                alt="TOTP QR Code"
                                style={{ width: '180px', height: '180px', objectFit: 'contain', borderRadius: '12px', background: '#fff' }}
                            />
                        </div>
                        <p style={{ marginBottom: '12px', lineHeight: 1.5 }}>
                            Quét mã QR bằng Google Authenticator hoặc Microsoft Authenticator để kích hoạt TOTP.
                        </p>
                        <label>
                            Mã xác thực 6 chữ số
                            <input
                                name="totpOtp"
                                type="text"
                                value={totpOtp}
                                onChange={(event) => setTotpOtp(event.target.value.trim())}
                                autoComplete="one-time-code"
                                inputMode="numeric"
                                placeholder="Nhập mã OTP"
                                required
                            />
                        </label>

                        {(totpError || error) && <p className="auth-page__error" role="alert">{totpError || error}</p>}
                        <button className="auth-page__submit" type="submit" disabled={totpSubmitting || isLoading}>
                            {totpSubmitting ? <CircularProgress size={22} color="inherit" /> : 'Kích hoạt TOTP'}
                        </button>
                    </form>
                ) : isCallback ? (
                    <form className="auth-page__form" onSubmit={handleSubmit}>
                        <label>
                            Mã OTP
                            <input
                                name="otp"
                                type="text"
                                value={otp}
                                onChange={(event) => setOtp(event.target.value.trim())}
                                autoComplete="one-time-code"
                                inputMode="numeric"
                                placeholder="Nhập 6 chữ số"
                                required
                            />
                        </label>

                        {error && <p className="auth-page__error" role="alert">{error}</p>}
                        <button className="auth-page__submit" type="submit" disabled={isLoading}>
                            {isLoading ? <CircularProgress size={22} color="inherit" /> : 'Xác minh'}
                        </button>
                    </form>
                ) : (
                    <>
                        <div className="auth-page__social" style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
                            <button
                                type="button"
                                className="auth-page__submit"
                                style={{ flex: 1, background: '#db4437' }}
                                onClick={() => {
                                    const baseUrl = process.env.REACT_APP_SERVER_URL || 'http://localhost:4000';
                                    window.location.href = `${baseUrl}/auth/google`;
                                }}
                            >
                                Google
                            </button>
                            <button
                                type="button"
                                className="auth-page__submit"
                                style={{ flex: 1, background: '#1877f2' }}
                                onClick={() => {
                                    const baseUrl = process.env.REACT_APP_SERVER_URL || 'http://localhost:4000';
                                    window.location.href = `${baseUrl}/auth/facebook`;
                                }}
                            >
                                Facebook
                            </button>
                        </div>

                        <form className="auth-page__form" onSubmit={handleSubmit}>
                            {isRegister && (
                                <label>
                                    Tên người dùng
                                    <input
                                        name="username"
                                        type="text"
                                        value={formData.username}
                                        onChange={handleChange}
                                        autoComplete="username"
                                        required
                                    />
                                </label>
                            )}
                            <label>
                                Email
                                <input
                                    name="email"
                                    type="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    autoComplete="email"
                                    required
                                />
                            </label>
                            <label>
                                Mật khẩu
                                <span className="auth-page__password">
                                    <input
                                        name="password"
                                        type={showPassword ? 'text' : 'password'}
                                        value={formData.password}
                                        onChange={handleChange}
                                        autoComplete={isRegister ? 'new-password' : 'current-password'}
                                        required
                                    />
                                    <button
                                        type="button"
                                        aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                                        onClick={() => setShowPassword((current) => !current)}
                                    >
                                        {showPassword ? <VisibilityOff /> : <Visibility />}
                                    </button>
                                </span>
                            </label>

                            {error && <p className="auth-page__error" role="alert">{error}</p>}
                            <button className="auth-page__submit" type="submit" disabled={isLoading}>
                                {isLoading ? <CircularProgress size={22} color="inherit" /> : (isRegister ? 'Đăng ký' : 'Đăng nhập')}
                            </button>
                        </form>

                        <p className="auth-page__switch">
                            {isRegister ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
                            <Link to={isRegister ? '/login' : '/register'}>
                                {isRegister ? 'Đăng nhập' : 'Đăng ký'}
                            </Link>
                        </p>
                    </>
                )}
            </section>
        </main>
    );
}

export default AuthPage;
