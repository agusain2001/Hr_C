import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { useToastStore } from '../store/toastStore';

// ─── Config ───
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';
const MAX_RETRIES = 2;
const RETRY_DELAY = 1000;

const api = axios.create({
    baseURL: API_BASE,
    headers: { 'Content-Type': 'application/json' },
    timeout: 30000,
});

// ─── Helpers ───

/**
 * Extract a human-readable error message from any Axios error response.
 */
export function extractErrorMessage(error: unknown): string {
    if (axios.isAxiosError(error)) {
        const data = error.response?.data;
        if (typeof data === 'object' && data !== null) {
            return data.message || data.detail || data.error || 'An error occurred';
        }
        if (typeof data === 'string') return data;
        if (error.code === 'ECONNABORTED') return 'Request timed out. Please try again.';
        if (error.code === 'ERR_NETWORK') return 'Network error. Check your connection.';
        if (error.response?.status === 429) return 'Too many requests. Please wait.';
        if (error.response?.status === 503) return 'Server is temporarily unavailable.';
        return error.message;
    }
    if (error instanceof Error) return error.message;
    return 'An unexpected error occurred';
}

/**
 * Sleep utility for retry delays.
 */
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

// ─── Request Interceptor (JWT + Request ID) ───
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem('access_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;

    // Add request tracking ID
    config.headers['X-Request-ID'] = `fe-${Date.now().toString(36)}`;

    return config;
});

// ─── Response Interceptor (Token Refresh + Retry) ───
api.interceptors.response.use(
    (res) => res,
    async (err: AxiosError) => {
        const config = err.config as InternalAxiosRequestConfig & { _retryCount?: number };

        // 401 → Token expired → Try refresh once, then redirect to login
        if (err.response?.status === 401 && !config.url?.includes('/auth/')) {
            const refreshToken = localStorage.getItem('refresh_token');
            if (refreshToken) {
                try {
                    const { data } = await axios.post(`${API_BASE}/auth/refresh`, {
                        refresh_token: refreshToken,
                    });
                    localStorage.setItem('access_token', data.access_token);
                    config.headers.Authorization = `Bearer ${data.access_token}`;
                    return api(config); // Retry original request
                } catch {
                    // Refresh failed → force logout
                }
            }
            localStorage.removeItem('access_token');
            localStorage.removeItem('refresh_token');
            localStorage.removeItem('user');
            window.location.href = '/login';
            return Promise.reject(err);
        }

        // Retry on 5xx and network errors (up to MAX_RETRIES)
        const retryCount = config._retryCount || 0;
        const isRetryable = (
            (err.response?.status && err.response.status >= 500) ||
            err.code === 'ERR_NETWORK' ||
            err.code === 'ECONNABORTED'
        );

        if (isRetryable && retryCount < MAX_RETRIES) {
            config._retryCount = retryCount + 1;
            await sleep(RETRY_DELAY * (retryCount + 1)); // Exponential backoff
            return api(config);
        }

        return Promise.reject(err);
    }
);

// ─── Auth API ───
export const authAPI = {
    login: (email: string, password: string) =>
        api.post('/auth/login', { email, password }),
    refresh: (refresh_token: string) =>
        api.post('/auth/refresh', { refresh_token }),
    logout: () => api.post('/auth/logout'),
    getMe: () => api.get('/auth/me'),
    listUsers: () => api.get('/auth/users'),
    register: (data: { email: string; full_name: string; password: string; role: string }) =>
        api.post('/auth/register', data),
};

// ─── Interview API ───
export const interviewAPI = {
    start: (role: string, email?: string) =>
        api.post('/interview/start', { role, candidate_email: email }),
    respond: (session_id: string, answer: string) =>
        api.post('/interview/respond', { session_id, answer }),
    goBack: (session_id: string) =>
        api.post('/interview/go-back', { session_id }),
    status: (session_id: string) =>
        api.get(`/interview/status/${session_id}`),
    submit: (session_id: string) =>
        api.post('/interview/submit', { session_id }),
};

// ─── Candidates API ───
export const candidateAPI = {
    list: (params: Record<string, unknown>) =>
        api.get('/candidates', { params }),
    get: (id: string) =>
        api.get(`/candidates/${id}`),
    updateStatus: (id: string, status: string, notes?: string) =>
        api.put(`/candidates/${id}/status`, { status, notes }),
    overrideScore: (id: string, new_score: number, reason: string) =>
        api.put(`/candidates/${id}/score`, { new_score, override_reason: reason }),
    delete: (id: string) =>
        api.delete(`/candidates/${id}`),
    export: (candidate_ids: string[], format = 'csv') =>
        api.post('/candidates/export', { candidate_ids, format }, { responseType: 'blob' }),
};

// ─── Scoring API ───
export const scoringAPI = {
    getCandidates: (role?: string) =>
        api.get('/scoring/candidates', { params: { role } }),
    recalculate: (id: string) =>
        api.post(`/scoring/recalculate/${id}`),
    topCandidates: (role?: string, limit = 10) =>
        api.get('/scoring/top-candidates', { params: { role, limit } }),
    rankAll: (role?: string) =>
        api.post('/scoring/rank-all', { params: { role } }),
    manualOverride: (data: {
        candidate_id: string;
        score_overrides?: Record<string, number>;
        rank_override?: number;
        reason: string;
    }) => api.put('/scoring/manual-override', data),
};

// ─── Dashboard API ───
export const dashboardAPI = {
    stats: () => api.get('/dashboard/stats'),
    activity: (limit = 20) =>
        api.get('/dashboard/recent-activity', { params: { limit } }),
    funnel: () => api.get('/dashboard/analytics/funnel'),
    scoreDistribution: (role?: string) =>
        api.get('/dashboard/analytics/score-distribution', { params: { role } }),
    notifications: (limit = 20) =>
        api.get('/dashboard/notifications', { params: { limit } }),
};

// ─── Scheduling API ───
export const schedulingAPI = {
    getSlots: (role?: string) =>
        api.get('/scheduling/available-slots', { params: { role } }),
    createSlots: (slots: unknown[]) =>
        api.post('/scheduling/create-slots', slots),
    bookSlot: (slot_id: string, candidate_id: string) =>
        api.post('/scheduling/book-slot', { slot_id, candidate_id }),
    listInterviews: () => api.get('/scheduling/interviews'),
    cancel: (booking_id: string) =>
        api.delete(`/scheduling/bookings/${booking_id}`),
};

// ─── Config API ───
export const configAPI = {
    getRoles: () => api.get('/config/roles'),
    getQuestions: (role?: string) =>
        api.get('/config/questions', { params: { role } }),
    getWeights: () => api.get('/config/scoring-weights'),
    updateWeights: (weights: Record<string, number>) =>
        api.put('/config/scoring-weights', weights),
};

export default api;
