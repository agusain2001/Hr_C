import { useEffect, useState } from 'react';
import {
    Box, Grid, Card, CardContent, Typography, Chip, Skeleton, Fade,
    useTheme,
} from '@mui/material';
import {
    People, TrendingUp, CheckCircle, Today,
} from '@mui/icons-material';
import {
    BarChart, Bar, PieChart, Pie, Cell, ResponsiveContainer,
    XAxis, YAxis, Tooltip, CartesianGrid, AreaChart, Area,
} from 'recharts';
import { dashboardAPI, extractErrorMessage } from '../services/api';
import { useToastStore } from '../store/toastStore';
import EmptyState from '../components/EmptyState';
import type { DashboardStats, FunnelStage, ScoreDistribution } from '../types';

const STATUS_COLORS: Record<string, string> = {
    in_progress: '#F59E0B', completed: '#3B82F6', shortlisted: '#10B981',
    rejected: '#EF4444', hired: '#6C63FF',
};
const PIE_COLORS = ['#2563EB', '#22C55E', '#3B82F6', '#F59E0B', '#EF4444', '#8B5CF6'];

function StatCard({ icon, label, value, color, sub, delay = 0 }: {
    icon: React.ReactNode; label: string; value: string | number; color: string; sub?: string; delay?: number;
}) {
    const theme = useTheme();
    const isLight = theme.palette.mode === 'light';
    return (
        <Fade in timeout={600 + delay}>
            <Card sx={{
                bgcolor: 'background.paper', position: 'relative', overflow: 'hidden',
                transition: 'transform 0.2s, box-shadow 0.2s',
                '&:hover': { transform: 'translateY(-4px)', boxShadow: isLight ? `0 8px 30px ${color}18` : `0 8px 30px ${color}22` },
            }}>
                <Box sx={{ position: 'absolute', right: -10, top: -10, opacity: 0.06, fontSize: 120 }}>{icon}</Box>
                <CardContent sx={{ position: 'relative', py: 3 }}>
                    <Typography variant="body2" color="text.secondary" gutterBottom>{label}</Typography>
                    <Typography variant="h4" fontWeight={700} sx={{ color }}>{value}</Typography>
                    {sub && <Typography variant="caption" color="text.secondary">{sub}</Typography>}
                </CardContent>
            </Card>
        </Fade>
    );
}

export default function DashboardPage() {
    const [stats, setStats] = useState<DashboardStats | null>(null);
    const [funnel, setFunnel] = useState<FunnelStage[]>([]);
    const [scoreDist, setScoreDist] = useState<ScoreDistribution | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const toast = useToastStore();
    const theme = useTheme();

    useEffect(() => {
        setLoading(true);
        setError(false);
        Promise.all([
            dashboardAPI.stats(),
            dashboardAPI.funnel(),
            dashboardAPI.scoreDistribution(),
        ]).then(([s, f, d]) => {
            setStats(s.data);
            setFunnel(f.data.funnel || []);
            setScoreDist(d.data);
        }).catch((err) => {
            setError(true);
            toast.error(extractErrorMessage(err));
        }).finally(() => setLoading(false));
    }, []);

    if (loading) return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Grid container spacing={2.5}>
                {[1, 2, 3, 4].map(i => (
                    <Grid key={i} size={{ xs: 12, sm: 6, md: 3 }}>
                        <Skeleton variant="rounded" height={120} sx={{ borderRadius: 3 }} />
                    </Grid>
                ))}
            </Grid>
            <Skeleton variant="rounded" height={360} sx={{ borderRadius: 3 }} />
            <Grid container spacing={2.5}>
                <Grid size={{ xs: 12, md: 6 }}><Skeleton variant="rounded" height={320} sx={{ borderRadius: 3 }} /></Grid>
                <Grid size={{ xs: 12, md: 6 }}><Skeleton variant="rounded" height={320} sx={{ borderRadius: 3 }} /></Grid>
            </Grid>
        </Box>
    );

    if (error) return <EmptyState variant="empty" title="Failed to load dashboard" subtitle="Could not connect to the server. Please check your connection and try again." />;

    const statusData = stats ? Object.entries(stats.by_status).map(([name, value]) => ({ name, value })) : [];
    const roleData = stats ? Object.entries(stats.by_role).map(([name, value]) => ({ name, value })) : [];
    const distData = scoreDist ? Object.entries(scoreDist.distribution).map(([range, count]) => ({ range, count })) : [];

    const isLight = theme.palette.mode === 'light';
    const gridStroke = isLight ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.06)';
    const axisStroke = isLight ? '#94A3B8' : '#94A3B8';
    const tooltipStyle = { background: isLight ? '#fff' : '#1E293B', border: `1px solid ${isLight ? '#E2E8F0' : 'rgba(255,255,255,0.1)'}`, borderRadius: 8 };

    return (
        <Box>
            {/* KPI Cards */}
            <Grid container spacing={2.5} sx={{ mb: 3 }}>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <StatCard icon={<People sx={{ fontSize: 'inherit' }} />} label="Total Candidates"
                        value={stats?.total_candidates || 0} color="#6C63FF" sub={`${stats?.this_week || 0} this week`} delay={0} />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <StatCard icon={<TrendingUp sx={{ fontSize: 'inherit' }} />} label="Completion Rate"
                        value={`${stats?.completion_rate || 0}%`} color="#06D6A0" delay={100} />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <StatCard icon={<Today sx={{ fontSize: 'inherit' }} />} label="Today"
                        value={stats?.today || 0} color="#3B82F6" sub={`${stats?.this_month || 0} this month`} delay={200} />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <StatCard icon={<CheckCircle sx={{ fontSize: 'inherit' }} />} label="Avg Score"
                        value={scoreDist?.avg_score ? `${scoreDist.avg_score}` : 'N/A'} color="#F59E0B" delay={300} />
                </Grid>
            </Grid>

            {/* Charts Row */}
            <Grid container spacing={2.5} sx={{ mb: 3 }}>
                {/* Funnel chart */}
                <Grid size={{ xs: 12, md: 8 }}>
                    <Fade in timeout={800}>
                        <Card sx={{ p: 3, height: 360 }}>
                            <Typography variant="h6" fontWeight={600} gutterBottom>Recruitment Funnel</Typography>
                            {funnel.length === 0 ? <EmptyState variant="empty" /> : (
                                <ResponsiveContainer width="100%" height={280}>
                                    <BarChart data={funnel} layout="vertical">
                                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                                        <XAxis type="number" stroke={axisStroke} />
                                        <YAxis type="category" dataKey="stage" width={140} stroke={axisStroke} />
                                        <Tooltip contentStyle={tooltipStyle} />
                                        <Bar dataKey="count" fill="#6C63FF" radius={[0, 6, 6, 0]} barSize={28} animationDuration={1200}>
                                            {funnel.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            )}
                        </Card>
                    </Fade>
                </Grid>

                {/* Status Pie */}
                <Grid size={{ xs: 12, md: 4 }}>
                    <Fade in timeout={900}>
                        <Card sx={{ p: 3, height: 360 }}>
                            <Typography variant="h6" fontWeight={600} gutterBottom>By Status</Typography>
                            {statusData.length === 0 ? <EmptyState variant="empty" /> : (
                                <>
                                    <ResponsiveContainer width="100%" height={220}>
                                        <PieChart>
                                            <Pie data={statusData} cx="50%" cy="50%" outerRadius={80} innerRadius={50}
                                                dataKey="value" paddingAngle={3} animationDuration={1000}>
                                                {statusData.map((entry, i) => (
                                                    <Cell key={i} fill={STATUS_COLORS[entry.name] || PIE_COLORS[i % PIE_COLORS.length]} />
                                                ))}
                                            </Pie>
                                            <Tooltip contentStyle={tooltipStyle} />
                                        </PieChart>
                                    </ResponsiveContainer>
                                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, justifyContent: 'center' }}>
                                        {statusData.map((s, i) => (
                                            <Chip key={i} label={`${s.name}: ${s.value}`} size="small"
                                                sx={{ bgcolor: (STATUS_COLORS[s.name] || PIE_COLORS[i]) + '22', color: STATUS_COLORS[s.name] || PIE_COLORS[i], fontSize: '0.7rem' }} />
                                        ))}
                                    </Box>
                                </>
                            )}
                        </Card>
                    </Fade>
                </Grid>
            </Grid>

            {/* Bottom Charts */}
            <Grid container spacing={2.5}>
                <Grid size={{ xs: 12, md: 6 }}>
                    <Fade in timeout={1000}>
                        <Card sx={{ p: 3, height: 320 }}>
                            <Typography variant="h6" fontWeight={600} gutterBottom>Score Distribution</Typography>
                            {distData.length === 0 ? <EmptyState variant="scoring" /> : (
                                <ResponsiveContainer width="100%" height={240}>
                                    <AreaChart data={distData}>
                                        <defs>
                                            <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#6C63FF" stopOpacity={0.3} />
                                                <stop offset="95%" stopColor="#6C63FF" stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                                        <XAxis dataKey="range" stroke={axisStroke} fontSize={11} />
                                        <YAxis stroke={axisStroke} />
                                        <Tooltip contentStyle={tooltipStyle} />
                                        <Area type="monotone" dataKey="count" stroke="#6C63FF" fill="url(#scoreGrad)" strokeWidth={2} animationDuration={1500} />
                                    </AreaChart>
                                </ResponsiveContainer>
                            )}
                        </Card>
                    </Fade>
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                    <Fade in timeout={1100}>
                        <Card sx={{ p: 3, height: 320 }}>
                            <Typography variant="h6" fontWeight={600} gutterBottom>Candidates by Role</Typography>
                            {roleData.length === 0 ? <EmptyState variant="empty" /> : (
                                <ResponsiveContainer width="100%" height={240}>
                                    <BarChart data={roleData}>
                                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                                        <XAxis dataKey="name" stroke={axisStroke} fontSize={11} />
                                        <YAxis stroke={axisStroke} />
                                        <Tooltip contentStyle={tooltipStyle} />
                                        <Bar dataKey="value" radius={[6, 6, 0, 0]} barSize={36} animationDuration={1200}>
                                            {roleData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            )}
                        </Card>
                    </Fade>
                </Grid>
            </Grid>
        </Box>
    );
}
