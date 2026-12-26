import { Fragment } from 'react';
import { useSelector } from 'react-redux';
import { Link, useLocation } from 'react-router-dom';
import { Button, CircularProgress, Stack } from '@mui/material';
import { LockOutlined as LockIcon } from '@mui/icons-material';
import { saveReturnTo } from '../features/auth/returnTo';

/** Chỉ quyết định hiển thị gì. Quyền thật sự luôn do server kiểm tra ở từng API. */
export default function Protected({ children }) {
    const location = useLocation();
    const { status } = useSelector((state) => state.auth);

    if (status === 'loading') {
        return <div className="app-center"><CircularProgress aria-label="Đang kiểm tra quyền truy cập" /></div>;
    }

    if (status !== 'authenticated') return (
        <main className="app-center">
            <LockIcon sx={{ fontSize: 56, color: 'var(--secondary-light)' }} />
            <h2 style={{ fontSize: '2rem' }}>Bạn cần đăng nhập</h2>
            <p style={{ color: 'var(--ink-500)' }}>Trang này chỉ dành cho người đã có tài khoản.</p>
            <Stack direction="row" spacing={1.5}>
                <Button variant="outlined" component={Link} to="/" size="large">Về trang chủ</Button>
                <Button variant="contained" component={Link} to="/login" onClick={() => saveReturnTo(location)} size="large">Đăng nhập</Button>
            </Stack>
        </main>
    );

    return <Fragment>{children}</Fragment>;
}