import { useState } from 'react';
import {
    Box, Card, TextField, Button, Typography, Alert, CircularProgress,
    InputAdornment, IconButton, Fade, Collapse, Link, Tooltip, useTheme,
} from '@mui/material';
import {
    Visibility, VisibilityOff, SmartToy, EmailOutlined, LockOutlined,
    DarkMode, LightMode,
} from '@mui/icons-material';
import { useAuthStore } from '../store/authStore';
import { useThemeStore } from '../store/themeStore';
import { useNavigate } from 'react-router-dom';
import { extractErrorMessage } from '../services/api';

export default function LoginPage() {
    const [email, setEmail] = useState('admin@hr-chatbot.com');
    const [password, setPassword] = useState('admin123');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const { login, isLoading } = useAuthStore();
    const { toggleMode } = useThemeStore();
    const navigate = useNavigate();
    const theme = useTheme();
    const isLight = theme.palette.mode === 'light';

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        if (!email.trim()) { setError('Please enter your email'); return; }
        if (!password) { setError('Please enter your password'); return; }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError('Please enter a valid email address'); return; }
        try {
            await login(email, password);
            navigate('/');
        } catch (err: any) {
            const msg = extractErrorMessage(err);
            if (err?.code === 'ERR_NETWORK' || err?.message?.includes('Network Error')) {
                setError('Cannot connect to server. Please make sure the backend is running.');
            } else {
                setError(msg);
            }
        }
    };

    return (
        <Box sx={{
            minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
            bgcolor: isLight ? '#F1F5F9' : '#0F172A',
            position: 'relative',
        }}>
            {/* Subtle decorative blobs */}
            <Box sx={{
                position: 'absolute', width: 350, height: 350, borderRadius: '50%',
                background: isLight
                    ? 'radial-gradient(circle, rgba(124,58,237,0.06) 0%, transparent 70%)'
                    : 'radial-gradient(circle, rgba(124,58,237,0.12) 0%, transparent 70%)',
                top: '10%', right: '20%', filter: 'blur(40px)', pointerEvents: 'none',
            }} />
            <Box sx={{
                position: 'absolute', width: 250, height: 250, borderRadius: '50%',
                background: isLight
                    ? 'radial-gradient(circle, rgba(37,99,235,0.05) 0%, transparent 70%)'
                    : 'radial-gradient(circle, rgba(37,99,235,0.08) 0%, transparent 70%)',
                bottom: '15%', left: '15%', filter: 'blur(40px)', pointerEvents: 'none',
            }} />

            <Fade in timeout={600}>
                <Card elevation={isLight ? 1 : 0} sx={{
                    p: { xs: 3.5, sm: 5 }, width: { xs: '90%', sm: 420 }, maxWidth: 420,
                    bgcolor: isLight ? '#FFFFFF' : '#1E293B',
                    border: 1, borderColor: isLight ? '#E2E8F0' : 'rgba(255,255,255,0.06)',
                    borderRadius: 4, position: 'relative',
                }}>
                    {/* Logo */}
                    <Box sx={{ textAlign: 'center', mb: 3.5 }}>
                        <Box sx={{
                            width: 56, height: 56, borderRadius: '50%', mx: 'auto', mb: 2,
                            background: 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            boxShadow: '0 6px 24px rgba(124,58,237,0.25)',
                        }}>
                            <SmartToy sx={{ fontSize: 28, color: '#fff' }} />
                        </Box>
                        <Typography variant="h5" fontWeight={700} sx={{ color: 'text.primary' }}>
                            HR Chatbot Admin
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                            Sign in to your dashboard
                        </Typography>
                    </Box>

                    <Collapse in={!!error}>
                        <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>
                            {error}
                        </Alert>
                    </Collapse>

                    <form onSubmit={handleSubmit}>
                        {/* Email */}
                        <Typography variant="body2" fontWeight={500} sx={{ mb: 0.5, color: 'text.primary' }}>
                            Email
                        </Typography>
                        <TextField
                            fullWidth value={email} onChange={e => setEmail(e.target.value)}
                            type="email" autoComplete="email" autoFocus
                            placeholder="admin@hr-chatbot.com"
                            size="small"
                            sx={{ mb: 2.5 }}
                            InputProps={{
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <EmailOutlined sx={{ fontSize: 18, color: 'text.secondary' }} />
                                    </InputAdornment>
                                ),
                            }}
                        />

                        {/* Password */}
                        <Typography variant="body2" fontWeight={500} sx={{ mb: 0.5, color: 'text.primary' }}>
                            Password
                        </Typography>
                        <TextField
                            fullWidth type={showPassword ? 'text' : 'password'}
                            value={password} onChange={e => setPassword(e.target.value)}
                            autoComplete="current-password"
                            placeholder="••••••••"
                            size="small"
                            sx={{ mb: 0.5 }}
                            InputProps={{
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <LockOutlined sx={{ fontSize: 18, color: 'text.secondary' }} />
                                    </InputAdornment>
                                ),
                                endAdornment: (
                                    <InputAdornment position="end">
                                        <IconButton onClick={() => setShowPassword(!showPassword)} edge="end" size="small" tabIndex={-1}>
                                            {showPassword
                                                ? <VisibilityOff sx={{ fontSize: 18 }} />
                                                : <Visibility sx={{ fontSize: 18 }} />}
                                        </IconButton>
                                    </InputAdornment>
                                ),
                            }}
                        />

                        {/* Forgot password */}
                        <Box sx={{ textAlign: 'right', mb: 3 }}>
                            <Link href="#" underline="hover" sx={{
                                fontSize: '0.8rem', color: '#7C3AED', fontWeight: 500, cursor: 'pointer',
                            }}>
                                Forgot password?
                            </Link>
                        </Box>

                        {/* Sign In button */}
                        <Button type="submit" fullWidth variant="contained" size="large" disabled={isLoading}
                            sx={{
                                py: 1.3, fontSize: '0.95rem', fontWeight: 600, borderRadius: 2.5,
                                background: 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)',
                                textTransform: 'none',
                                boxShadow: '0 4px 16px rgba(124,58,237,0.3)',
                                '&:hover': {
                                    background: 'linear-gradient(135deg, #6D28D9 0%, #5B21B6 100%)',
                                    boxShadow: '0 6px 24px rgba(124,58,237,0.4)',
                                    transform: 'translateY(-1px)',
                                },
                                transition: 'all 0.25s',
                            }}>
                            {isLoading ? <CircularProgress size={22} color="inherit" /> : 'Sign In'}
                        </Button>
                    </form>
                </Card>
            </Fade>

            {/* Dark mode toggle — bottom right */}
            <Tooltip title={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}>
                <IconButton
                    onClick={toggleMode}
                    sx={{
                        position: 'fixed', bottom: 24, right: 24,
                        bgcolor: isLight ? '#1E293B' : '#F8FAFC',
                        color: isLight ? '#F8FAFC' : '#1E293B',
                        width: 44, height: 44,
                        boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                        '&:hover': {
                            bgcolor: isLight ? '#334155' : '#E2E8F0',
                        },
                    }}
                >
                    {isLight ? <DarkMode sx={{ fontSize: 20 }} /> : <LightMode sx={{ fontSize: 20 }} />}
                </IconButton>
            </Tooltip>
        </Box>
    );
}
