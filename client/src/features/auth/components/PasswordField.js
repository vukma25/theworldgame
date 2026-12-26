import { useState } from 'react';
import { Visibility, VisibilityOff } from '@mui/icons-material';

export default function PasswordField({ label = 'Mật khẩu', value, onChange, isNew = false, ...props }) {
    const [visible, setVisible] = useState(false);

    return (
        <label>
            {label}
            <span className="auth-page__password">
                <input
                    type={visible ? 'text' : 'password'}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    autoComplete={isNew ? 'new-password' : 'current-password'}
                    minLength={isNew ? 10 : undefined}
                    required
                    {...props}
                />
                <button
                    type="button"
                    aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    onClick={() => setVisible(!visible)}
                >
                    {visible ? <VisibilityOff /> : <Visibility />}
                </button>
            </span>
            {isNew && <small>Ít nhất 10 ký tự.</small>}
        </label>
    );
}
