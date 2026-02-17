import React from 'react';
import { Box, Typography, Button } from '@mui/material';
import { ErrorOutline, Refresh } from '@mui/icons-material';

interface Props { children: React.ReactNode }
interface State { hasError: boolean; error: Error | null }

export default class ErrorBoundary extends React.Component<Props, State> {
    constructor(props: Props) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, info: React.ErrorInfo) {
        console.error('ErrorBoundary caught:', error, info);
    }

    render() {
        if (this.state.hasError) {
            return (
                <Box sx={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center',
                    justifyContent: 'center', minHeight: '60vh', gap: 2,
                }}>
                    <ErrorOutline sx={{ fontSize: 64, color: 'error.main', opacity: 0.6 }} />
                    <Typography variant="h5" fontWeight={600} color="text.primary">Something went wrong</Typography>
                    <Typography variant="body2" color="text.secondary" textAlign="center" maxWidth={400}>
                        {this.state.error?.message || 'An unexpected error occurred. Please try again.'}
                    </Typography>
                    <Button variant="contained" startIcon={<Refresh />} onClick={() => window.location.reload()}
                        sx={{ mt: 1 }}>Reload Page</Button>
                </Box>
            );
        }
        return this.props.children;
    }
}
