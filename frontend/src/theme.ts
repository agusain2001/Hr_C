import { createTheme, type PaletteMode } from '@mui/material/styles';

export function getTheme(mode: PaletteMode) {
    const isLight = mode === 'light';

    return createTheme({
        palette: {
            mode,
            primary: {
                main: isLight ? '#2563EB' : '#3B82F6',
                light: isLight ? '#60A5FA' : '#60A5FA',
                dark: isLight ? '#1D4ED8' : '#2563EB',
            },
            secondary: {
                main: isLight ? '#7C3AED' : '#8B5CF6',
                light: isLight ? '#A78BFA' : '#A78BFA',
                dark: isLight ? '#5B21B6' : '#7C3AED',
            },
            background: {
                default: isLight ? '#F8FAFC' : '#0F172A',
                paper: isLight ? '#FFFFFF' : '#1E293B',
            },
            error: { main: '#EF4444' },
            warning: { main: '#F59E0B' },
            success: { main: '#22C55E' },
            info: { main: '#3B82F6' },
            text: {
                primary: isLight ? '#1E293B' : '#F1F5F9',
                secondary: isLight ? '#64748B' : '#94A3B8',
            },
            divider: isLight ? '#E2E8F0' : 'rgba(255,255,255,0.08)',
        },
        typography: {
            fontFamily: '"Inter", "Roboto", sans-serif',
            h4: { fontWeight: 700, letterSpacing: '-0.02em' },
            h5: { fontWeight: 600, letterSpacing: '-0.01em' },
            h6: { fontWeight: 600 },
        },
        shape: { borderRadius: 12 },
        components: {
            MuiCssBaseline: {
                styleOverrides: {
                    body: {
                        transition: 'background-color 0.3s ease, color 0.3s ease',
                    },
                },
            },
            MuiCard: {
                styleOverrides: {
                    root: {
                        backgroundImage: 'none',
                        border: isLight ? '1px solid #E2E8F0' : '1px solid rgba(255,255,255,0.06)',
                        boxShadow: isLight
                            ? '0 1px 3px rgba(0,0,0,0.04), 0 1px 2px rgba(0,0,0,0.06)'
                            : '0 1px 3px rgba(0,0,0,0.3)',
                        transition: 'box-shadow 0.2s, transform 0.2s, background-color 0.3s',
                    },
                },
            },
            MuiButton: {
                styleOverrides: {
                    root: {
                        textTransform: 'none',
                        fontWeight: 600,
                        borderRadius: 10,
                    },
                    containedPrimary: {
                        background: isLight
                            ? 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)'
                            : 'linear-gradient(135deg, #3B82F6 0%, #2563EB 100%)',
                        '&:hover': {
                            background: isLight
                                ? 'linear-gradient(135deg, #3B82F6 0%, #2563EB 100%)'
                                : 'linear-gradient(135deg, #60A5FA 0%, #3B82F6 100%)',
                        },
                    },
                },
            },
            MuiChip: {
                styleOverrides: {
                    root: { fontWeight: 500, borderRadius: 8 },
                },
            },
            MuiTableCell: {
                styleOverrides: {
                    root: {
                        borderColor: isLight ? '#F1F5F9' : 'rgba(255,255,255,0.06)',
                    },
                    head: {
                        fontWeight: 600,
                        color: isLight ? '#64748B' : '#94A3B8',
                        textTransform: 'uppercase' as const,
                        fontSize: '0.75rem',
                        letterSpacing: '0.05em',
                    },
                },
            },
            MuiPaper: {
                styleOverrides: {
                    root: { backgroundImage: 'none' },
                },
            },
            MuiDrawer: {
                styleOverrides: {
                    paper: {
                        backgroundImage: 'none',
                    },
                },
            },
        },
    });
}

// Default export for backward compat
const theme = getTheme('light');
export default theme;
