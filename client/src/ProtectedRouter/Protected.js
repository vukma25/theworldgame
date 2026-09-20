// import { Fragment, useLayoutEffect, useState } from 'react';
// import { useSelector } from 'react-redux';
// import { Navigate } from 'react-router-dom';
// import api from '../lib/api';

// export default function Protected({ children, path = "/" }) {
//     const { user, accessToken } = useSelector((state) => state.auth)
//     const [forbidden, setForbidden] = useState(false)

//     useLayoutEffect(() => {
//         if (!user || !accessToken) { setForbidden(true); return; }

//         (async function () {
//             try {
//                 const res = await api.get("/auth/allow-access-route")
//                 const { message } = res?.data

//                 if (message !== "allow") { setForbidden(true) }
//             } catch (err) {
//                 console.error(err)
//             }
//         })()
//     }, [])

//     if (forbidden) {
//         return <Navigate to={path} replace />
//     }

//     return (
//         <Fragment>
//             {children}
//         </Fragment>
//     )
// }


import { Fragment, useLayoutEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
    Box, Container, Typography, Button, CircularProgress,
    Paper, Stack, Alert, AlertTitle
} from '@mui/material';
import {
    LockOutlined as LockIcon,
    Home as HomeIcon,
    Login as LoginIcon
} from '@mui/icons-material';
import api from '../lib/api';

export default function Protected({ children, path = "/" }) {
    const navigate = useNavigate();
    const { user, accessToken } = useSelector((state) => state.auth);
    const [loading, setLoading] = useState(true);
    const [forbidden, setForbidden] = useState(false);
    const [error, setError] = useState(null);

    useLayoutEffect(() => {
        let isMounted = true;

        const checkAccess = async () => {
            // Kiểm tra đăng nhập
            if (!user || !accessToken) {
                if (isMounted) {
                    setForbidden(true);
                    setError("Bạn cần đăng nhập để sử dụng tính năng này");
                    setLoading(false);
                }
                return;
            }

            // Kiểm tra quyền truy cập
            try {
                const res = await api.get("/auth/allow-access-route");
                const { message } = res?.data;

                if (isMounted) {
                    if (message !== "allow") {
                        setForbidden(true);
                        setError("Bạn không có quyền truy cập vào trang này");
                    }
                    setLoading(false);
                }
            } catch (err) {
                if (isMounted) {
                    console.error(err);
                    setError("Có lỗi xảy ra khi kiểm tra quyền truy cập");
                    setForbidden(true);
                    setLoading(false);
                }
            }
        };

        checkAccess();

        return () => {
            isMounted = false;
        };
    }, [user, accessToken]);

    if (loading) {
        return (
            <Box
                display="flex"
                justifyContent="center"
                alignItems="center"
                minHeight="100vh"
                flexDirection="column"
                gap={2}
            >
                <CircularProgress size={48} />
                <Typography variant="body1" color="text.secondary">
                    Đang kiểm tra quyền truy cập...
                </Typography>
            </Box>
        );
    }

    if (forbidden) {
        const isNotLoggedIn = !user || !accessToken;

        return (
            <Container maxWidth="sm">
                <Box
                    display="flex"
                    justifyContent="center"
                    alignItems="center"
                    minHeight="100vh"
                >
                    <Paper
                        elevation={3}
                        sx={{
                            p: 4,
                            width: '100%',
                            textAlign: 'center',
                        }}
                    >
                        <Box sx={{ mb: 3 }}>
                            <LockIcon
                                sx={{
                                    fontSize: 64,
                                    color: 'error.main'
                                }}
                            />
                        </Box>

                        <Alert severity="error" sx={{ mb: 3, display: "flex", justifyContent: "center" }}>
                            <AlertTitle>
                                <Typography variant="h6" component="div">
                                    Truy cập bị từ chối
                                </Typography>
                            </AlertTitle>
                            <Typography variant="body2">
                                {error}
                            </Typography>
                        </Alert>

                        <Stack
                            direction={{ xs: 'column', sm: 'row' }}
                            spacing={2}
                            justifyContent="center"
                            sx={{ mt: 2 }}
                        >
                            <Button
                                variant="outlined"
                                startIcon={<HomeIcon />}
                                onClick={() => navigate("/")}
                                size="large"
                            >
                                Về trang chủ
                            </Button>

                            {isNotLoggedIn && (
                                <Button
                                    variant="contained"
                                    startIcon={<LoginIcon />}
                                    onClick={() => navigate("/login")}
                                    size="large"
                                >
                                    Đăng nhập
                                </Button>
                            )}
                        </Stack>
                    </Paper>
                </Box>
            </Container>
        );
    }

    return <Fragment>{children}</Fragment>;
}