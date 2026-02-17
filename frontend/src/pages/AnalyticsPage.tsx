import { useEffect, useState } from 'react';
import {
    Box, Card, Grid, Typography, Skeleton, FormControl, InputLabel, Select, MenuItem,
} from '@mui/material';
import {
    BarChart, Bar, PieChart, Pie, Cell, ResponsiveContainer, XAxis, YAxis,
    Tooltip, CartesianGrid, LineChart, Line, AreaChart, Area,
} from 'recharts';
import { dashboardAPI } from '../services/api';
import type { DashboardStats, FunnelStage, ScoreDistribution } from '../types';

const COLORS = ['#6C63FF', '#06D6A0', '#3B82F6', '#F59E0B', '#EF4444', '#EC4899', '#8B5CF6', '#14B8A6'];
const tooltipStyle = { background: '#1E293B', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8 };

export default function AnalyticsPage() {
    const [stats, setStats] = useState<DashboardStats | null>(null);
    const [funnel, setFunnel] = useState<FunnelStage[]>([]);
    const [scoreDist, setScoreDist] = useState<ScoreDistribution | null>(null);
    const [role, setRole] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        Promise.all([
            dashboardAPI.stats(),
            dashboardAPI.funnel(),
            dashboardAPI.scoreDistribution(role || undefined),
        ]).then(([s, f, d]) => {
            setStats(s.data); setFunnel(f.data.funnel); setScoreDist(d.data);
        }).finally(() => setLoading(false));
    }, [role]);

    if (loading) return <Box>{[1, 2, 3].map(i => <Skeleton key={i} variant="rounded" height={120} sx={{ mb: 2 }} />)}</Box>;

    const roleData = stats ? Object.entries(stats.by_role).map(([name, value]) => ({ name, value })) : [];
    const statusData = stats ? Object.entries(stats.by_status).map(([name, value]) => ({ name, value })) : [];
    const avgScoreData = stats ? Object.entries(stats.avg_scores).map(([name, value]) => ({ name, value: +value.toFixed(1) })) : [];
    const distData = scoreDist ? Object.entries(scoreDist.distribution).map(([range, count]) => ({ range, count })) : [];

    return (
        <Box>
            <Box sx={{ mb: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
                <Typography variant="h5" fontWeight={700} sx={{ flex: 1 }}>Reports & Analytics</Typography>
                <FormControl size="small" sx={{ minWidth: 180 }}>
                    <InputLabel>Role Filter</InputLabel>
                    <Select value={role} onChange={e => setRole(e.target.value)} label="Role Filter">
                        <MenuItem value="">All Roles</MenuItem>
                        {['Software Developer', 'Marketing', 'Sales', 'Data Analyst', 'HR'].map(r => <MenuItem key={r} value={r}>{r}</MenuItem>)}
                    </Select>
                </FormControl>
            </Box>

            <Grid container spacing={2.5}>
                {/* Pipeline Funnel */}
                <Grid size={{ xs: 12, md: 8 }}>
                    <Card sx={{ p: 3, height: 380 }}>
                        <Typography variant="h6" gutterBottom>Recruitment Pipeline</Typography>
                        <ResponsiveContainer width="100%" height={300}>
                            <BarChart data={funnel}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                                <XAxis dataKey="stage" stroke="#94A3B8" fontSize={11} />
                                <YAxis stroke="#94A3B8" />
                                <Tooltip contentStyle={tooltipStyle} />
                                <Bar dataKey="count" radius={[6, 6, 0, 0]} barSize={40}>
                                    {funnel.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </Card>
                </Grid>

                {/* Status Pie */}
                <Grid size={{ xs: 12, md: 4 }}>
                    <Card sx={{ p: 3, height: 380 }}>
                        <Typography variant="h6" gutterBottom>Status Breakdown</Typography>
                        <ResponsiveContainer width="100%" height={300}>
                            <PieChart>
                                <Pie data={statusData} cx="50%" cy="50%" outerRadius={100} innerRadius={60}
                                    dataKey="value" paddingAngle={3} label={({ name, value }) => `${name}: ${value}`}>
                                    {statusData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                                </Pie>
                                <Tooltip contentStyle={tooltipStyle} />
                            </PieChart>
                        </ResponsiveContainer>
                    </Card>
                </Grid>

                {/* Score Distribution */}
                <Grid size={{ xs: 12, md: 6 }}>
                    <Card sx={{ p: 3, height: 360 }}>
                        <Typography variant="h6" gutterBottom>Score Distribution</Typography>
                        <ResponsiveContainer width="100%" height={280}>
                            <AreaChart data={distData}>
                                <defs>
                                    <linearGradient id="ag" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#6C63FF" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#6C63FF" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                                <XAxis dataKey="range" stroke="#94A3B8" fontSize={11} />
                                <YAxis stroke="#94A3B8" />
                                <Tooltip contentStyle={tooltipStyle} />
                                <Area type="monotone" dataKey="count" stroke="#6C63FF" fill="url(#ag)" strokeWidth={2} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </Card>
                </Grid>

                {/* Average Scores by Role */}
                <Grid size={{ xs: 12, md: 6 }}>
                    <Card sx={{ p: 3, height: 360 }}>
                        <Typography variant="h6" gutterBottom>Average Score by Role</Typography>
                        <ResponsiveContainer width="100%" height={280}>
                            <BarChart data={avgScoreData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                                <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} />
                                <YAxis domain={[0, 100]} stroke="#94A3B8" />
                                <Tooltip contentStyle={tooltipStyle} />
                                <Bar dataKey="value" radius={[6, 6, 0, 0]} barSize={36}>
                                    {avgScoreData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </Card>
                </Grid>

                {/* Candidates by Role */}
                <Grid size={12}>
                    <Card sx={{ p: 3, height: 360 }}>
                        <Typography variant="h6" gutterBottom>Candidates per Role</Typography>
                        <ResponsiveContainer width="100%" height={280}>
                            <BarChart data={roleData} layout="vertical">
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                                <XAxis type="number" stroke="#94A3B8" />
                                <YAxis type="category" dataKey="name" width={140} stroke="#94A3B8" />
                                <Tooltip contentStyle={tooltipStyle} />
                                <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={24}>
                                    {roleData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </Card>
                </Grid>
            </Grid>
        </Box>
    );
}
