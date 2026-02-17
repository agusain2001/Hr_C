import { create } from 'zustand';
import type { User } from '../types';
import { authAPI } from '../services/api';

interface AuthState {
    user: User | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    login: (email: string, password: string) => Promise<void>;
    logout: () => void;
    checkAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
    user: null,
    isAuthenticated: !!localStorage.getItem('access_token'),
    isLoading: false,

    login: async (email, password) => {
        set({ isLoading: true });
        try {
            const { data } = await authAPI.login(email, password);
            localStorage.setItem('access_token', data.access_token);
            localStorage.setItem('refresh_token', data.refresh_token);
            set({ user: data.user, isAuthenticated: true, isLoading: false });
        } catch {
            set({ isLoading: false });
            throw new Error('Invalid credentials');
        }
    },

    logout: () => {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        set({ user: null, isAuthenticated: false });
    },

    checkAuth: async () => {
        if (!localStorage.getItem('access_token')) {
            set({ isAuthenticated: false });
            return;
        }
        try {
            const { data } = await authAPI.getMe();
            set({ user: data, isAuthenticated: true });
        } catch {
            localStorage.removeItem('access_token');
            set({ user: null, isAuthenticated: false });
        }
    },
}));
