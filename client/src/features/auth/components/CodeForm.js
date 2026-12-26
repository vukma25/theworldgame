import { useState } from 'react';
import { CircularProgress } from '@mui/material';
import { errorMessage } from '../authApi';
import { useCountdown } from '../useCountdown';
import '../../../assets/styles/AuthPage.css';

/**
 * Form nhập mã, dùng chung cho Email OTP và TOTP ở mọi nơi.
 * onSubmit(code) và onResend() trả về promise; onResend chỉ có với Email OTP.
 */
export default function CodeForm({ flow, onSubmit, onResend, onCancel, submitLabel = 'Xác minh', allowBackup = true }) {
    const isEmail = flow.stage === 'email_otp';
    const [code, setCode] = useState('');
    const [useBackup, setUseBackup] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [cooldown, setCooldown] = useState({ seconds: flow.resendIn ?? 0 });
    const resendIn = useCountdown(cooldown.seconds);
    const length = isEmail ? 8 : 6;

    async function run(task) {
        setBusy(true);
        setError('');
        setNotice('');
        try {
            await task();
        } catch (failure) {
            setError(errorMessage(failure));
            setCode('');
        } finally {
            setBusy(false);
        }
    }

    function handleSubmit(event) {
        event.preventDefault();
        run(() => onSubmit(code));
    }

    function handleResend() {
        run(async () => {
            await onResend();
            // Số lẻ khác lần trước để bộ đếm luôn khởi động lại.
            setCooldown(({ seconds }) => ({ seconds: seconds === 60 ? 60.001 : 60 }));
            setNotice('Đã gửi mã mới. Mã cũ không còn hiệu lực.');
        });
    }

    return (
        <form className="auth-page__form" onSubmit={handleSubmit}>
            <p className="auth-page__hint">
                {isEmail && <>Mã xác thực 8 chữ số đã được gửi đến <strong>{flow.email}</strong>. Hãy kiểm tra cả thư rác.</>}
                {!isEmail && !useBackup && 'Nhập mã 6 chữ số trong ứng dụng xác thực của bạn.'}
                {!isEmail && useBackup && 'Nhập một mã dự phòng. Mỗi mã chỉ dùng được một lần.'}
            </p>
            <label>
                {useBackup ? 'Mã dự phòng' : 'Mã xác thực'}
                <input
                    className="auth-page__code"
                    name="code"
                    type="text"
                    value={code}
                    onChange={(event) => setCode(useBackup
                        ? event.target.value.toUpperCase().slice(0, 11)
                        : event.target.value.replace(/\D/g, '').slice(0, length))}
                    autoComplete="one-time-code"
                    inputMode={useBackup ? 'text' : 'numeric'}
                    placeholder={useBackup ? 'XXXXX-XXXXX' : '0'.repeat(length)}
                    autoFocus
                    required
                />
            </label>

            {error && <p className="auth-page__error" role="alert">{error}</p>}
            {notice && <p className="auth-page__notice" role="status">{notice}</p>}

            <button className="auth-page__submit" type="submit" disabled={busy || code.length < (useBackup ? 10 : length)}>
                {busy ? <CircularProgress size={22} color="inherit" /> : submitLabel}
            </button>

            <div className="auth-page__links">
                {onResend && (
                    <button type="button" onClick={handleResend} disabled={busy || resendIn > 0}>
                        {resendIn > 0 ? `Gửi lại mã sau ${resendIn}s` : 'Gửi lại mã'}
                    </button>
                )}
                {!isEmail && allowBackup && (
                    <button type="button" onClick={() => { setUseBackup(!useBackup); setCode(''); setError(''); }}>
                        {useBackup ? 'Dùng ứng dụng xác thực' : 'Dùng mã dự phòng'}
                    </button>
                )}
                {onCancel && <button type="button" onClick={onCancel}>Hủy</button>}
            </div>
        </form>
    );
}
