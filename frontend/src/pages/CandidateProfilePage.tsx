import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    Box, Card, CardContent, Grid, Typography, Chip, Button, Avatar,
    Divider, Skeleton, IconButton, Breadcrumbs, Link, Tooltip,
    useTheme, useMediaQuery, Stack, CircularProgress,
} from '@mui/material';
import {
    ArrowBack, Email, Phone, LocationOn, School, Work,
    Close, Star, EventNote, LinkedIn, Language,
    FiberManualRecord,
} from '@mui/icons-material';
import {
    RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
    ResponsiveContainer, Tooltip as RTooltip,
} from 'recharts';
import { candidateAPI } from '../services/api';
import type { CandidateProfile } from '../types';

/* ── helpers ── */
function ScoreGauge({ score }: { score: number }) {
    const color = score >= 75 ? '#22C55E' : score >= 50 ? '#F59E0B' : '#EF4444';
    const label = score >= 75 ? 'High Potential' : score >= 50 ? 'Moderate' : 'Needs Review';
    return (
        <Box sx={{ position: 'relative', display: 'inline-flex' }}>
            <CircularProgress
                variant="determinate"
                value={100}
                size={130}
                thickness={4}
                sx={{ color: 'rgba(0,0,0,0.06)', position: 'absolute' }}
            />
            <CircularProgress
                variant="determinate"
                value={score}
                size={130}
                thickness={4}
                sx={{ color, '& .MuiCircularProgress-circle': { strokeLinecap: 'round' } }}
            />
            <Box sx={{
                position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center',
            }}>
                <Typography variant="h4" fontWeight={800} sx={{ color }}>{Math.round(score)}</Typography>
                <Typography variant="caption" color="text.secondary">/100</Typography>
            </Box>
        </Box>
    );
}

function ScoreBarRow({ label, value, max = 100 }: { label: string; value: number; max?: number }) {
    const pct = Math.min(100, (value / max) * 100);
    const color = pct >= 70 ? '#22C55E' : pct >= 40 ? '#F59E0B' : '#EF4444';
    return (
        <Box sx={{ mb: 1.5 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                <Typography variant="body2" fontWeight={500}>{label}</Typography>
                <Typography variant="body2" fontWeight={700} sx={{ color }}>{Math.round(value)}</Typography>
            </Box>
            <Box sx={{
                height: 6, borderRadius: 3, bgcolor: 'rgba(0,0,0,0.06)', overflow: 'hidden',
            }}>
                <Box sx={{ height: '100%', width: `${pct}%`, borderRadius: 3, bgcolor: color, transition: 'width 0.8s ease' }} />
            </Box>
        </Box>
    );
}

export default function CandidateProfilePage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));
    const isLight = theme.palette.mode === 'light';
    const [profile, setProfile] = useState<CandidateProfile | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!id) return;
        setLoading(true);
        candidateAPI.profile(id)
            .then(({ data }) => setProfile(data))
            .catch(() => { })
            .finally(() => setLoading(false));
    }, [id]);

    if (loading) return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Skeleton variant="rounded" height={24} width={250} />
            <Skeleton variant="rounded" height={140} />
            <Grid container spacing={3}>
                <Grid size={{ xs: 12, md: 7 }}><Skeleton variant="rounded" height={400} /></Grid>
                <Grid size={{ xs: 12, md: 5 }}><Skeleton variant="rounded" height={400} /></Grid>
            </Grid>
        </Box>
    );

    if (!profile) return (
        <Box sx={{ textAlign: 'center', py: 10 }}>
            <Typography variant="h6">Candidate not found</Typography>
            <Button onClick={() => navigate('/candidates')} sx={{ mt: 2 }}>Go back</Button>
        </Box>
    );

    const { candidate, scores, responses } = profile;
    const overall = scores?.overall_score ?? 0;
    const details = scores?.details || {} as Record<string, unknown>;

    return (
        <Box>
            {/* Breadcrumbs */}
            <Breadcrumbs sx={{ mb: 2 }}>
                <Link underline="hover" color="text.secondary" href="#" onClick={(e) => { e.preventDefault(); navigate('/'); }}
                    sx={{ cursor: 'pointer', fontSize: '0.85rem' }}>Dashboard</Link>
                <Link underline="hover" color="text.secondary" href="#" onClick={(e) => { e.preventDefault(); navigate('/candidates'); }}
                    sx={{ cursor: 'pointer', fontSize: '0.85rem' }}>Candidates</Link>
                <Typography color="text.primary" fontSize="0.85rem" fontWeight={600}>
                    {candidate.full_name}
                </Typography>
            </Breadcrumbs>

            {/* Header Card */}
            <Card sx={{ p: { xs: 2, sm: 3 }, mb: 3 }}>
                <Box sx={{
                    display: 'flex', alignItems: 'flex-start', gap: { xs: 2, sm: 3 },
                    flexDirection: isMobile ? 'column' : 'row',
                }}>
                    <Avatar sx={{
                        width: 72, height: 72, bgcolor: '#2563EB',
                        fontSize: '1.5rem', fontWeight: 700,
                    }}>
                        {candidate.full_name?.[0] || 'C'}
                    </Avatar>

                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="h5" fontWeight={700}>{candidate.full_name}</Typography>
                        <Typography color="text.secondary" gutterBottom>
                            Application for {candidate.role_applied || 'Position'}
                        </Typography>
                        <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 1 }}>
                            {candidate.skills?.slice(0, 3).map((s: string, i: number) => (
                                <Chip key={i} label={s} size="small"
                                    sx={{
                                        bgcolor: isLight ? '#EEF2FF' : 'rgba(99,102,241,0.15)',
                                        color: '#6366F1', fontWeight: 500, fontSize: '0.75rem',
                                    }}
                                />
                            ))}
                            {candidate.preferred_location && (
                                <Chip label={candidate.preferred_location} size="small" variant="outlined"
                                    sx={{ fontSize: '0.75rem' }}
                                />
                            )}
                        </Stack>
                    </Box>

                    <Stack direction={{ xs: 'row', sm: 'row' }} gap={1} flexWrap="wrap" sx={{ mt: isMobile ? 1 : 0 }}>
                        <Button variant="outlined" color="error" size="small" startIcon={<Close />}
                            sx={{ borderRadius: 2, textTransform: 'none' }}>
                            Reject
                        </Button>
                        <Button variant="outlined" size="small" startIcon={<Star />}
                            sx={{ borderRadius: 2, textTransform: 'none', borderColor: '#F59E0B', color: '#F59E0B' }}>
                            Shortlist
                        </Button>
                        <Button variant="contained" size="small" startIcon={<EventNote />}
                            sx={{ borderRadius: 2, textTransform: 'none' }}>
                            Schedule Interview
                        </Button>
                    </Stack>
                </Box>
            </Card>

            {/* Content columns */}
            <Grid container spacing={3}>
                {/* Left Column */}
                <Grid size={{ xs: 12, md: 7 }}>
                    {/* Personal Information */}
                    <Card sx={{ mb: 3, p: { xs: 2.5, sm: 3 } }}>
                        <Typography variant="h6" fontWeight={600} gutterBottom>Personal Information</Typography>
                        <Grid container spacing={2}>
                            <Grid size={{ xs: 12, sm: 6 }}>
                                <InfoRow icon={<Email fontSize="small" />}
                                    label="Email" value={candidate.email || '—'} />
                            </Grid>
                            <Grid size={{ xs: 12, sm: 6 }}>
                                <InfoRow icon={<Phone fontSize="small" />}
                                    label="Phone" value={candidate.phone || '—'} />
                            </Grid>
                            <Grid size={{ xs: 12, sm: 6 }}>
                                <InfoRow icon={<LocationOn fontSize="small" />}
                                    label="Location" value={candidate.current_location || '—'} />
                            </Grid>
                            <Grid size={{ xs: 12, sm: 6 }}>
                                <InfoRow icon={<LinkedIn fontSize="small" />}
                                    label="LinkedIn" value={candidate.linkedin_profile ? 'View Profile' : '—'} />
                            </Grid>
                        </Grid>
                    </Card>

                    {/* Work Experience */}
                    {candidate.work_experience && candidate.work_experience.length > 0 && (
                        <Card sx={{ mb: 3, p: { xs: 2.5, sm: 3 } }}>
                            <Typography variant="h6" fontWeight={600} gutterBottom>Work Experience</Typography>
                            {candidate.work_experience.map((w: Record<string, string>, i: number) => (
                                <Box key={i} sx={{ display: 'flex', gap: 2, mb: i < candidate.work_experience.length - 1 ? 3 : 0 }}>
                                    {/* Timeline dot */}
                                    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', pt: 0.5 }}>
                                        <FiberManualRecord sx={{ fontSize: 12, color: 'primary.main' }} />
                                        {i < candidate.work_experience.length - 1 && (
                                            <Box sx={{ width: 2, flex: 1, bgcolor: 'divider', mt: 0.5 }} />
                                        )}
                                    </Box>
                                    <Box>
                                        <Typography fontWeight={600} fontSize="0.9rem">
                                            {w.role || w.title || 'Role'}
                                        </Typography>
                                        <Typography variant="body2" color="primary.main" fontWeight={500}>
                                            {w.company || '—'}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">
                                            {w.duration || w.start_date || '—'}
                                        </Typography>
                                        {w.description && (
                                            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                                                {w.description}
                                            </Typography>
                                        )}
                                    </Box>
                                </Box>
                            ))}
                        </Card>
                    )}

                    {/* Education */}
                    {candidate.education && candidate.education.length > 0 && (
                        <Card sx={{ p: { xs: 2.5, sm: 3 } }}>
                            <Typography variant="h6" fontWeight={600} gutterBottom>Education</Typography>
                            {candidate.education.map((e: Record<string, string>, i: number) => (
                                <Box key={i} sx={{ display: 'flex', gap: 2, mb: i < candidate.education.length - 1 ? 2.5 : 0 }}>
                                    <Box sx={{
                                        width: 40, height: 40, borderRadius: '10px',
                                        bgcolor: isLight ? '#EEF2FF' : 'rgba(99,102,241,0.15)',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                                    }}>
                                        <School sx={{ color: '#6366F1', fontSize: 20 }} />
                                    </Box>
                                    <Box>
                                        <Typography fontWeight={600} fontSize="0.9rem">
                                            {e.degree || e.qualification || 'Degree'}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary">
                                            {e.institution || e.university || '—'}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">
                                            {e.year || e.graduation_year || '—'}
                                        </Typography>
                                    </Box>
                                </Box>
                            ))}
                        </Card>
                    )}
                </Grid>

                {/* Right Column */}
                <Grid size={{ xs: 12, md: 5 }}>
                    {/* AI Fit Analysis */}
                    <Card sx={{ mb: 3, p: { xs: 2.5, sm: 3 } }}>
                        <Typography variant="h6" fontWeight={600} gutterBottom>AI Fit Analysis</Typography>
                        <Box sx={{ textAlign: 'center', mb: 2.5 }}>
                            <ScoreGauge score={overall} />
                            <Chip
                                label={overall >= 75 ? '⭐ High Potential' : overall >= 50 ? '🔹 Moderate' : '⚠️ Needs Review'}
                                size="small"
                                sx={{
                                    mt: 2,
                                    bgcolor: overall >= 75 ? '#DCFCE7' : overall >= 50 ? '#FEF3C7' : '#FEE2E2',
                                    color: overall >= 75 ? '#16A34A' : overall >= 50 ? '#D97706' : '#DC2626',
                                    fontWeight: 600,
                                }}
                            />
                        </Box>
                        <Divider sx={{ mb: 2 }} />
                        <ScoreBarRow label="Experience" value={(details as any)?.experience_score || 0} />
                        <ScoreBarRow label="Skills" value={(details as any)?.technical_score || 0} />
                        <ScoreBarRow label="Stability" value={(details as any)?.stability_score || 0} />
                        <ScoreBarRow label="Communication" value={(details as any)?.communication_score || 0} />
                    </Card>

                    {/* Chatbot Insights */}
                    {scores?.summary && (
                        <Card sx={{ mb: 3, p: { xs: 2.5, sm: 3 } }}>
                            <Typography variant="h6" fontWeight={600} gutterBottom>Chatbot Insights</Typography>
                            <Box sx={{
                                p: 2, borderRadius: 2,
                                bgcolor: isLight ? '#F0F9FF' : 'rgba(59,130,246,0.08)',
                                borderLeft: 3, borderColor: 'primary.main', mb: 2,
                            }}>
                                <Typography variant="body2" color="text.secondary" fontStyle="italic">
                                    "{scores.summary}"
                                </Typography>
                            </Box>
                            {scores.strengths && scores.strengths.length > 0 && (
                                <Box>
                                    <Typography variant="body2" fontWeight={600} gutterBottom>Key Strengths</Typography>
                                    {scores.strengths.map((s: string, i: number) => (
                                        <Box key={i} sx={{ display: 'flex', gap: 1, mb: 0.5 }}>
                                            <Typography color="primary.main" fontSize="0.85rem">•</Typography>
                                            <Typography variant="body2" color="text.secondary">{s}</Typography>
                                        </Box>
                                    ))}
                                </Box>
                            )}
                            {scores.concerns && scores.concerns.length > 0 && (
                                <Box sx={{ mt: 1.5 }}>
                                    <Typography variant="body2" fontWeight={600} gutterBottom>Areas of Concern</Typography>
                                    {scores.concerns.map((s: string, i: number) => (
                                        <Box key={i} sx={{ display: 'flex', gap: 1, mb: 0.5 }}>
                                            <Typography color="warning.main" fontSize="0.85rem">•</Typography>
                                            <Typography variant="body2" color="text.secondary">{s}</Typography>
                                        </Box>
                                    ))}
                                </Box>
                            )}
                        </Card>
                    )}

                    {/* Typing Assessment */}
                    {candidate.typing_speed != null && (
                        <Card sx={{ p: { xs: 2.5, sm: 3 } }}>
                            <Typography variant="h6" fontWeight={600} gutterBottom>Typing Assessment</Typography>
                            <Grid container spacing={2}>
                                <Grid size={{ xs: 6 }}>
                                    <Box sx={{
                                        p: 2, borderRadius: 2, textAlign: 'center',
                                        bgcolor: isLight ? '#F0FDF4' : 'rgba(34,197,94,0.08)',
                                    }}>
                                        <Typography variant="h5" fontWeight={700} color="#22C55E">
                                            {candidate.typing_speed}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">WPM</Typography>
                                    </Box>
                                </Grid>
                                <Grid size={{ xs: 6 }}>
                                    <Box sx={{
                                        p: 2, borderRadius: 2, textAlign: 'center',
                                        bgcolor: isLight ? '#EFF6FF' : 'rgba(37,99,235,0.08)',
                                    }}>
                                        <Typography variant="h5" fontWeight={700} color="#2563EB">
                                            {candidate.typing_accuracy != null ? `${candidate.typing_accuracy}%` : '—'}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">Accuracy</Typography>
                                    </Box>
                                </Grid>
                            </Grid>
                        </Card>
                    )}
                </Grid>
            </Grid>
        </Box>
    );
}

/* Small reusable info row */
function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
    return (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{
                width: 32, height: 32, borderRadius: '8px',
                bgcolor: 'rgba(37,99,235,0.08)', display: 'flex',
                alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                color: 'primary.main',
            }}>
                {icon}
            </Box>
            <Box>
                <Typography variant="caption" color="text.secondary">{label}</Typography>
                <Typography variant="body2" fontWeight={500}>{value}</Typography>
            </Box>
        </Box>
    );
}
