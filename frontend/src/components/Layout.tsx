import { useState, useEffect, useCallback } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
    Box, AppBar, Toolbar, Typography, Drawer, List, ListItemButton,
    ListItemIcon, ListItemText, IconButton, Avatar, Divider, Tooltip,
    useMediaQuery, useTheme, Badge, Popover, Button, Dialog,
    DialogTitle, DialogContent, DialogActions, Stack, Chip,
    CircularProgress,
} from '@mui/material';
import {
    Dashboard, People, WorkOutline, BarChart, EventNote, Settings,
    Logout, Menu as MenuIcon, ChevronLeft,
    Notifications, HelpOutline, DarkMode, LightMode,
    Close, CheckCircle, Schedule, PersonAdd, FiberManualRecord,
    Keyboard, OpenInNew, Info, Star,
} from '@mui/icons-material';
import { useAuthStore } from '../store/authStore';
import { useThemeStore } from '../store/themeStore';
import { dashboardAPI } from '../services/api';

const DRAWER_WIDTH = 240;

const navItems = [
    { path: '/', label: 'Dashboard', icon: <Dashboard /> },
    { path: '/candidates', label: 'Candidates', icon: <People /> },
    { path: '/scoring', label: 'Roles', icon: <WorkOutline /> },
    { path: '/analytics', label: 'Analytics', icon: <BarChart /> },
    { path: '/scheduling', label: 'Interviews', icon: <EventNote /> },
];

/* ── Notification type → icon/color mapping ── */
const NOTIF_CONFIG: Record<string, { icon: React.ReactNode; color: string }> = {
    new_candidate: { icon: <PersonAdd sx={{ fontSize: 18 }} />, color: '#2563EB' },
    interview_completed: { icon: <CheckCircle sx={{ fontSize: 18 }} />, color: '#22C55E' },
    candidate_shortlisted: { icon: <Star sx={{ fontSize: 18 }} />, color: '#F59E0B' },
    upcoming_interview: { icon: <Schedule sx={{ fontSize: 18 }} />, color: '#8B5CF6' },
};
const DEFAULT_NOTIF = { icon: <Notifications sx={{ fontSize: 18 }} />, color: '#6B7280' };

interface Notification {
    id: string;
    type: string;
    title: string;
    message: string;
    time: string;
    read: boolean;
}

export default function Layout() {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));
    const [mobileOpen, setMobileOpen] = useState(false);
    const { user, logout } = useAuthStore();
    const { mode, toggleMode } = useThemeStore();
    const navigate = useNavigate();
    const location = useLocation();
    const isLight = mode === 'light';

    /* ── Notification state ── */
    const [notifAnchor, setNotifAnchor] = useState<HTMLButtonElement | null>(null);
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [notifLoading, setNotifLoading] = useState(false);
    const unreadCount = notifications.filter(n => !n.read).length;

    const fetchNotifications = useCallback(async () => {
        try {
            setNotifLoading(true);
            const { data } = await dashboardAPI.notifications(20);
            const items: Notification[] = (data.notifications || []).map(
                (n: { id: string; type: string; title: string; message: string; time: string }) => ({
                    ...n,
                    read: false,
                }),
            );
            setNotifications(items);
        } catch {
            // silently fail — notifications are non-critical
        } finally {
            setNotifLoading(false);
        }
    }, []);

    // Fetch on mount + auto-refresh every 60s
    useEffect(() => {
        fetchNotifications();
        const interval = setInterval(fetchNotifications, 60_000);
        return () => clearInterval(interval);
    }, [fetchNotifications]);

    const handleMarkRead = (id: string) => {
        setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
    };
    const handleDismiss = (id: string) => {
        setNotifications(prev => prev.filter(n => n.id !== id));
    };
    const handleMarkAllRead = () => {
        setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    };

    /* ── Help dialog state ── */
    const [helpOpen, setHelpOpen] = useState(false);

    const handleNav = (path: string) => {
        navigate(path);
        if (isMobile) setMobileOpen(false);
    };

    const drawerContent = (
        <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            {/* Brand */}
            <Toolbar sx={{ px: 2.5, gap: 1.5 }}>
                <Box sx={{
                    width: 32, height: 32, borderRadius: '8px',
                    background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '1rem', color: '#fff', fontWeight: 800,
                }}>
                    T
                </Box>
                <Typography variant="h6" sx={{
                    fontWeight: 700, fontSize: '1.1rem',
                    color: 'text.primary',
                }}>
                    TalentAI
                </Typography>
                {isMobile && (
                    <IconButton onClick={() => setMobileOpen(false)} sx={{ ml: 'auto' }} size="small">
                        <ChevronLeft />
                    </IconButton>
                )}
            </Toolbar>

            <Divider />

            {/* Nav items */}
            <List sx={{ px: 1.5, pt: 1.5, flex: 1 }}>
                {navItems.map((item) => {
                    const active = location.pathname === item.path ||
                        (item.path !== '/' && location.pathname.startsWith(item.path));
                    return (
                        <ListItemButton
                            key={item.path}
                            onClick={() => handleNav(item.path)}
                            sx={{
                                borderRadius: 2, mb: 0.5, minHeight: 44,
                                bgcolor: active
                                    ? isLight ? 'rgba(37,99,235,0.08)' : 'rgba(59,130,246,0.12)'
                                    : 'transparent',
                                '&:hover': {
                                    bgcolor: active
                                        ? isLight ? 'rgba(37,99,235,0.12)' : 'rgba(59,130,246,0.18)'
                                        : isLight ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.04)',
                                },
                                ...(active && {
                                    '&::before': {
                                        content: '""', position: 'absolute', left: 0, top: '20%', bottom: '20%',
                                        width: 3, borderRadius: 2, bgcolor: 'primary.main',
                                    },
                                }),
                            }}
                        >
                            <ListItemIcon sx={{
                                minWidth: 36,
                                color: active ? 'primary.main' : 'text.secondary',
                            }}>
                                {item.icon}
                            </ListItemIcon>
                            <ListItemText
                                primary={item.label}
                                primaryTypographyProps={{
                                    fontSize: '0.875rem',
                                    fontWeight: active ? 600 : 400,
                                    color: active ? 'primary.main' : 'text.secondary',
                                }}
                            />
                        </ListItemButton>
                    );
                })}
            </List>

            {/* Settings */}
            <List sx={{ px: 1.5 }}>
                <ListItemButton
                    onClick={() => handleNav('/settings')}
                    sx={{ borderRadius: 2, minHeight: 44 }}
                >
                    <ListItemIcon sx={{ minWidth: 36, color: 'text.secondary' }}>
                        <Settings />
                    </ListItemIcon>
                    <ListItemText
                        primary="Settings"
                        primaryTypographyProps={{ fontSize: '0.875rem', color: 'text.secondary' }}
                    />
                </ListItemButton>
            </List>

            {/* User section */}
            <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Avatar sx={{
                        width: 36, height: 36,
                        bgcolor: '#22C55E', fontSize: '0.875rem', fontWeight: 600,
                    }}>
                        {user?.full_name?.[0] || 'A'}
                    </Avatar>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="body2" noWrap fontWeight={600} color="text.primary">
                            {user?.full_name || 'Admin'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" noWrap>
                            {user?.role?.replace('_', ' ') || 'HR Manager'}
                        </Typography>
                    </Box>
                    <Tooltip title="Logout">
                        <IconButton size="small" onClick={logout} sx={{ color: 'text.secondary' }}>
                            <Logout fontSize="small" />
                        </IconButton>
                    </Tooltip>
                </Box>
            </Box>
        </Box>
    );

    return (
        <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
            {/* Sidebar */}
            {isMobile ? (
                <Drawer
                    variant="temporary"
                    open={mobileOpen}
                    onClose={() => setMobileOpen(false)}
                    ModalProps={{ keepMounted: true }}
                    sx={{
                        '& .MuiDrawer-paper': {
                            width: DRAWER_WIDTH, boxSizing: 'border-box',
                            bgcolor: 'background.paper',
                            borderRight: 1, borderColor: 'divider',
                        },
                    }}
                >
                    {drawerContent}
                </Drawer>
            ) : (
                <Drawer
                    variant="permanent"
                    sx={{
                        width: DRAWER_WIDTH, flexShrink: 0,
                        '& .MuiDrawer-paper': {
                            width: DRAWER_WIDTH, boxSizing: 'border-box',
                            bgcolor: 'background.paper',
                            borderRight: 1, borderColor: 'divider',
                        },
                    }}
                >
                    {drawerContent}
                </Drawer>
            )}

            {/* Main content */}
            <Box component="main" sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                {/* Top bar */}
                <AppBar position="sticky" elevation={0} sx={{
                    bgcolor: 'background.paper',
                    borderBottom: 1, borderColor: 'divider',
                    color: 'text.primary',
                }}>
                    <Toolbar sx={{ gap: 1 }}>
                        {isMobile && (
                            <IconButton onClick={() => setMobileOpen(true)} edge="start" sx={{ mr: 1, color: 'text.primary' }}>
                                <MenuIcon />
                            </IconButton>
                        )}

                        <Typography variant="h6" sx={{ fontWeight: 600, flex: 1 }}>
                            {navItems.find(i => i.path === location.pathname ||
                                (i.path !== '/' && location.pathname.startsWith(i.path)))?.label
                                || (location.pathname.startsWith('/candidates/') ? 'Candidate Overview' : 'Dashboard')}
                        </Typography>

                        {/* Theme toggle */}
                        <Tooltip title={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}>
                            <IconButton onClick={toggleMode} sx={{ color: 'text.secondary' }}>
                                {isLight ? <DarkMode /> : <LightMode />}
                            </IconButton>
                        </Tooltip>

                        {/* Notifications */}
                        <Tooltip title="Notifications">
                            <IconButton
                                onClick={(e) => setNotifAnchor(e.currentTarget)}
                                sx={{ color: 'text.secondary' }}
                            >
                                <Badge badgeContent={unreadCount} color="error"
                                    variant={unreadCount > 0 ? 'standard' : 'dot'}
                                    invisible={unreadCount === 0}>
                                    <Notifications />
                                </Badge>
                            </IconButton>
                        </Tooltip>

                        {/* Help */}
                        <Tooltip title="Help & Shortcuts">
                            <IconButton onClick={() => setHelpOpen(true)} sx={{ color: 'text.secondary' }}>
                                <HelpOutline />
                            </IconButton>
                        </Tooltip>
                    </Toolbar>
                </AppBar>

                <Box sx={{ flex: 1, p: { xs: 2, sm: 3 }, overflow: 'auto' }}>
                    <Outlet />
                </Box>
            </Box>

            {/* ─── Notifications Popover ─── */}
            <Popover
                open={Boolean(notifAnchor)}
                anchorEl={notifAnchor}
                onClose={() => setNotifAnchor(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                slotProps={{
                    paper: {
                        sx: {
                            width: 360, maxHeight: 440, borderRadius: 3,
                            border: 1, borderColor: 'divider', mt: 1,
                            boxShadow: isLight
                                ? '0 10px 40px rgba(0,0,0,0.1)'
                                : '0 10px 40px rgba(0,0,0,0.4)',
                        },
                    },
                }}
            >
                {/* Header */}
                <Box sx={{
                    px: 2.5, py: 2, display: 'flex', alignItems: 'center',
                    justifyContent: 'space-between', borderBottom: 1, borderColor: 'divider',
                }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="subtitle1" fontWeight={700}>Notifications</Typography>
                        {unreadCount > 0 && (
                            <Chip label={unreadCount} size="small" color="error"
                                sx={{ height: 20, fontSize: '0.7rem', fontWeight: 700 }} />
                        )}
                    </Box>
                    {unreadCount > 0 && (
                        <Button size="small" onClick={handleMarkAllRead}
                            sx={{ textTransform: 'none', fontSize: '0.75rem' }}>
                            Mark all read
                        </Button>
                    )}
                </Box>

                {/* Notification list */}
                <Box sx={{ maxHeight: 340, overflow: 'auto' }}>
                    {notifLoading ? (
                        <Box sx={{ textAlign: 'center', py: 4 }}>
                            <CircularProgress size={28} />
                        </Box>
                    ) : notifications.length === 0 ? (
                        <Box sx={{ textAlign: 'center', py: 4 }}>
                            <Notifications sx={{ fontSize: 40, color: 'text.disabled', mb: 1 }} />
                            <Typography variant="body2" color="text.secondary">
                                No notifications
                            </Typography>
                            <Typography variant="caption" color="text.disabled">
                                Notifications about candidates & interviews will appear here
                            </Typography>
                        </Box>
                    ) : (
                        notifications.map((n) => {
                            const cfg = NOTIF_CONFIG[n.type] || DEFAULT_NOTIF;
                            return (
                                <Box
                                    key={n.id}
                                    onClick={() => handleMarkRead(n.id)}
                                    sx={{
                                        px: 2.5, py: 1.5, display: 'flex', gap: 1.5,
                                        cursor: 'pointer', position: 'relative',
                                        bgcolor: n.read ? 'transparent'
                                            : isLight ? 'rgba(37,99,235,0.04)' : 'rgba(59,130,246,0.06)',
                                        '&:hover': {
                                            bgcolor: isLight ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.03)',
                                        },
                                        borderBottom: 1, borderColor: 'divider',
                                        transition: 'background 0.2s',
                                    }}
                                >
                                    {/* Icon */}
                                    <Box sx={{
                                        width: 34, height: 34, borderRadius: '50%',
                                        bgcolor: `${cfg.color}15`, color: cfg.color,
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        flexShrink: 0, mt: 0.3,
                                    }}>
                                        {cfg.icon}
                                    </Box>

                                    {/* Content */}
                                    <Box sx={{ flex: 1, minWidth: 0 }}>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                            {!n.read && (
                                                <FiberManualRecord sx={{ fontSize: 8, color: '#2563EB' }} />
                                            )}
                                            <Typography variant="body2" fontWeight={n.read ? 400 : 600} noWrap>
                                                {n.title}
                                            </Typography>
                                        </Box>
                                        <Typography variant="caption" color="text.secondary"
                                            sx={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                                            {n.message}
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: 'text.disabled', mt: 0.3, display: 'block' }}>
                                            {n.time}
                                        </Typography>
                                    </Box>

                                    {/* Dismiss */}
                                    <IconButton size="small"
                                        onClick={(e) => { e.stopPropagation(); handleDismiss(n.id); }}
                                        sx={{ alignSelf: 'flex-start', color: 'text.disabled', mt: 0.3 }}>
                                        <Close sx={{ fontSize: 14 }} />
                                    </IconButton>
                                </Box>
                            );
                        })
                    )}
                </Box>
            </Popover>

            {/* ─── Help Dialog ─── */}
            <Dialog open={helpOpen} onClose={() => setHelpOpen(false)} maxWidth="sm" fullWidth
                PaperProps={{ sx: { borderRadius: 3 } }}>
                <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <HelpOutline sx={{ color: 'primary.main' }} />
                        <Typography variant="h6" fontWeight={700}>Help & Info</Typography>
                    </Box>
                    <IconButton size="small" onClick={() => setHelpOpen(false)}>
                        <Close />
                    </IconButton>
                </DialogTitle>
                <DialogContent dividers>
                    {/* Navigation section */}
                    <Typography variant="subtitle2" fontWeight={700} gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <Info sx={{ fontSize: 16, color: 'primary.main' }} /> Quick Navigation
                    </Typography>
                    <Stack spacing={0.5} sx={{ mb: 3, pl: 0.5 }}>
                        {navItems.map(item => (
                            <Box key={item.path} sx={{
                                display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer',
                                py: 0.5, px: 1, borderRadius: 1,
                                '&:hover': { bgcolor: isLight ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.04)' },
                            }} onClick={() => { handleNav(item.path); setHelpOpen(false); }}>
                                <Box sx={{ color: 'text.secondary' }}>{item.icon}</Box>
                                <Typography variant="body2">{item.label}</Typography>
                                <OpenInNew sx={{ fontSize: 12, color: 'text.disabled', ml: 'auto' }} />
                            </Box>
                        ))}
                    </Stack>

                    {/* Keyboard shortcuts */}
                    <Typography variant="subtitle2" fontWeight={700} gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <Keyboard sx={{ fontSize: 16, color: 'primary.main' }} /> Keyboard Shortcuts
                    </Typography>
                    <Stack spacing={0.5} sx={{ mb: 3 }}>
                        {[
                            { keys: ['Ctrl', 'K'], desc: 'Quick search' },
                            { keys: ['Ctrl', 'D'], desc: 'Toggle dark mode' },
                            { keys: ['Ctrl', 'N'], desc: 'New interview' },
                            { keys: ['Esc'], desc: 'Close dialogs' },
                        ].map(s => (
                            <Box key={s.desc} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', py: 0.5 }}>
                                <Typography variant="body2" color="text.secondary">{s.desc}</Typography>
                                <Box sx={{ display: 'flex', gap: 0.5 }}>
                                    {s.keys.map(k => (
                                        <Chip key={k} label={k} size="small" variant="outlined"
                                            sx={{ height: 22, fontSize: '0.7rem', fontWeight: 600, borderRadius: 1 }} />
                                    ))}
                                </Box>
                            </Box>
                        ))}
                    </Stack>

                    {/* About */}
                    <Divider sx={{ mb: 2 }} />
                    <Box sx={{ textAlign: 'center' }}>
                        <Typography variant="body2" fontWeight={600}>TalentAI — HR Chatbot Admin</Typography>
                        <Typography variant="caption" color="text.secondary">
                            AI-powered interview screening & candidate management
                        </Typography>
                        <Typography variant="caption" color="text.disabled" display="block" sx={{ mt: 0.5 }}>
                            Version 1.0.0
                        </Typography>
                    </Box>
                </DialogContent>
                <DialogActions sx={{ px: 3, py: 1.5 }}>
                    <Button onClick={() => setHelpOpen(false)} variant="contained" size="small"
                        sx={{ borderRadius: 2, textTransform: 'none' }}>
                        Got it
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
