import { create } from 'zustand';

type ThemeMode = 'light' | 'dark';

interface ThemeState {
    mode: ThemeMode;
    toggleMode: () => void;
    setMode: (mode: ThemeMode) => void;
}

const getInitialMode = (): ThemeMode => {
    try {
        const stored = localStorage.getItem('theme-mode');
        if (stored === 'dark' || stored === 'light') return stored;
    } catch { }
    return 'light';
};

export const useThemeStore = create<ThemeState>((set) => ({
    mode: getInitialMode(),
    toggleMode: () =>
        set((state) => {
            const next = state.mode === 'light' ? 'dark' : 'light';
            localStorage.setItem('theme-mode', next);
            return { mode: next };
        }),
    setMode: (mode) => {
        localStorage.setItem('theme-mode', mode);
        set({ mode });
    },
}));
