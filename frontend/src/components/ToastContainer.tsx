import { Snackbar, Alert, Stack, Slide } from '@mui/material';
import { useToastStore } from '../store/toastStore';

export default function ToastContainer() {
    const { toasts, removeToast } = useToastStore();

    return (
        <Stack
            spacing={1}
            sx={{
                position: 'fixed', bottom: 24, right: 24, zIndex: 9999,
                maxWidth: 420, width: '100%',
            }}
        >
            {toasts.map((toast) => (
                <Slide key={toast.id} direction="left" in mountOnEnter unmountOnExit>
                    <Alert
                        severity={toast.severity}
                        variant="filled"
                        onClose={() => removeToast(toast.id)}
                        sx={{
                            borderRadius: 2,
                            boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
                            '& .MuiAlert-message': { fontWeight: 500 },
                        }}
                    >
                        {toast.message}
                    </Alert>
                </Slide>
            ))}
        </Stack>
    );
}
