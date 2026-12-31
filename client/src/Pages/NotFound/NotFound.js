
import { useEffect } from 'react';
import { useRouteError, Link } from 'react-router';
import { Button, Stack } from '@mui/material';
import { setSeo } from '../../seo/useSeo';

function NotFound() {
    const error = useRouteError();
    useEffect(() => { setSeo({ title: 'Không tìm thấy trang | TheWorldGame' }) }, []);

    return (
        <main className="app-center">
            <p style={{ fontSize: '6.4rem', fontWeight: 800, lineHeight: 1, color: 'var(--brand-secondary)' }}>{error?.status || '404'}</p>
            <p>Trang bạn tìm không tồn tại hoặc đã được chuyển đi.</p>
            <Stack direction="row" spacing={1.5}>
                <Button component={Link} to="/" variant="contained" size="large">Trang chủ</Button>
                <Button component={Link} to="/games" variant="outlined" size="large">Tất cả trò chơi</Button>
            </Stack>
        </main>
    );
}

export default NotFound;