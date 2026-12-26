import { useCallback, useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@mui/material';
import { authApi, errorCode } from './authApi';
import CodeForm from './components/CodeForm';

/**
 * Bọc một thao tác nhạy cảm: server yêu cầu xác thực lại thì hiện hộp thoại nhập mã rồi tự chạy tiếp.
 *   const { withStepUp, stepUpDialog } = useStepUp();
 *   await withStepUp('totp:disable', () => authApi.disableTotp());
 * Trả về undefined nếu người dùng hủy.
 */
export function useStepUp() {
    const [pending, setPending] = useState(null);

    const withStepUp = useCallback(async (action, call) => {
        try {
            return await call();
        } catch (error) {
            if (errorCode(error) !== 'STEP_UP_REQUIRED') throw error;
        }
        const { flow } = await authApi.startStepUp(action);
        const confirmed = await new Promise((resolve) => { setPending({ action, flow, resolve }); });
        setPending(null);
        return confirmed ? call() : undefined;
    }, []);

    const stepUpDialog = pending && (
        <Dialog open onClose={() => pending.resolve(false)} maxWidth="xs" fullWidth>
            <DialogTitle>Xác thực lại</DialogTitle>
            <DialogContent>
                <CodeForm
                    flow={pending.flow}
                    onSubmit={async (code) => {
                        await authApi.verifyStepUp(pending.action, code);
                        pending.resolve(true);
                    }}
                    onResend={pending.flow.stage === 'email_otp' ? () => authApi.resendStepUp(pending.action) : undefined}
                    onCancel={() => pending.resolve(false)}
                />
            </DialogContent>
        </Dialog>
    );

    return { withStepUp, stepUpDialog };
}
