import { useEffect, useState } from 'react';
import {
    Box, Card, Table, TableBody, TableCell, TableContainer, TableHead,
    TableRow, Typography, Chip, Select, MenuItem, FormControl, InputLabel,
    Button, IconButton, Tooltip, Skeleton, Dialog, DialogTitle,
    DialogContent, DialogActions, TextField, Fade,
} from '@mui/material';
import { Refresh, EmojiEvents, TuneRounded } from '@mui/icons-material';
import { scoringAPI, extractErrorMessage } from '../services/api';
import { useToastStore } from '../store/toastStore';
import EmptyState from '../components/EmptyState';
import type { ScoredCandidate } from '../types';

export default function ScoringPage() {
    const toast = useToastStore();
    const [candidates, setCandidates] = useState<ScoredCandidate[]>([]);
    const [roleFilter, setRoleFilter] = useState('');
    const [loading, setLoading] = useState(true);
    const [ranking, setRanking] = useState(false);
    const [overrideDialog, setOverrideDialog] = useState<ScoredCandidate | null>(null);
    const [overrideScores, setOverrideScores] = useState<Record<string, string>>({});
    const [overrideReason, setOverrideReason] = useState('');
    const [overriding, setOverriding] = useState(false);

    const fetchData = async () => {
        setLoading(true);
        try {
            const { data } = await scoringAPI.getCandidates(roleFilter || undefined);
            setCandidates(data.candidates);
        } catch (err) {
            toast.error(extractErrorMessage(err));
        }
        setLoading(false);
    };

    useEffect(() => { fetchData(); }, [roleFilter]);

    const handleRankAll = async () => {
        setRanking(true);
        try {
            const { data } = await scoringAPI.rankAll(roleFilter || undefined);
            toast.success(`Rankings updated for ${data.ranked_count} candidate(s)`);
            fetchData();
        } catch (err) {
            toast.error(extractErrorMessage(err));
        }
        setRanking(false);
    };

    const handleOverride = async () => {
        if (!overrideDialog) return;
        if (!overrideReason.trim()) { toast.warning('Please provide a reason for the override'); return; }

        setOverriding(true);
        try {
            const scores: Record<string, number> = {};
            Object.entries(overrideScores).forEach(([k, v]) => { if (v) scores[k] = parseFloat(v); });
            await scoringAPI.manualOverride({
                candidate_id: overrideDialog.candidate_id,
                score_overrides: scores,
                reason: overrideReason,
            });
            toast.success(`Scores overridden for ${overrideDialog.full_name || 'candidate'}`);
            setOverrideDialog(null); setOverrideScores({}); setOverrideReason('');
            fetchData();
        } catch (err) {
            toast.error(extractErrorMessage(err));
        }
        setOverriding(false);
    };

    const medalColor = (rank: number | null) => {
        if (rank === 1) return '#FFD700';
        if (rank === 2) return '#C0C0C0';
        if (rank === 3) return '#CD7F32';
        return undefined;
    };

    return (
        <Box>
            <Fade in timeout={400}>
                <Card sx={{ p: 2, mb: 2.5, display: 'flex', gap: 2, alignItems: 'center' }}>
                    <FormControl size="small" sx={{ minWidth: 180 }}>
                        <InputLabel>Filter by role</InputLabel>
                        <Select value={roleFilter} onChange={e => setRoleFilter(e.target.value)} label="Filter by role">
                            <MenuItem value="">All Roles</MenuItem>
                            {['Software Developer', 'Marketing', 'Sales', 'Data Analyst', 'HR'].map(r => <MenuItem key={r} value={r}>{r}</MenuItem>)}
                        </Select>
                    </FormControl>
                    <Box sx={{ flex: 1 }} />
                    <Typography variant="caption" color="text.secondary">
                        {candidates.length} scored candidate{candidates.length !== 1 ? 's' : ''}
                    </Typography>
                    <Button variant="outlined" startIcon={<Refresh />} onClick={handleRankAll} disabled={ranking}>
                        {ranking ? 'Ranking…' : 'Re-rank All'}
                    </Button>
                </Card>
            </Fade>

            <Fade in timeout={600}>
                <Card>
                    <TableContainer>
                        <Table>
                            <TableHead>
                                <TableRow>
                                    <TableCell width={60} align="center" sx={{ fontWeight: 700 }}>Rank</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>Candidate</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>Role</TableCell>
                                    <TableCell align="center" sx={{ fontWeight: 700 }}>Overall</TableCell>
                                    <TableCell align="center" sx={{ fontWeight: 700 }}>Exp (25)</TableCell>
                                    <TableCell align="center" sx={{ fontWeight: 700 }}>Skills (20)</TableCell>
                                    <TableCell align="center" sx={{ fontWeight: 700 }}>Stab (15)</TableCell>
                                    <TableCell align="center" sx={{ fontWeight: 700 }}>Comm (20)</TableCell>
                                    <TableCell align="center" sx={{ fontWeight: 700 }}>Fit (20)</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                                    <TableCell align="center" sx={{ fontWeight: 700 }}>Action</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {loading ? [...Array(5)].map((_, i) => (
                                    <TableRow key={i}>{[...Array(11)].map((_, j) => <TableCell key={j}><Skeleton variant="rounded" height={24} /></TableCell>)}</TableRow>
                                )) : candidates.length === 0 ? (
                                    <TableRow><TableCell colSpan={11} sx={{ py: 6, border: 0 }}>
                                        <EmptyState variant="scoring" title="No scored candidates" subtitle="Score data will appear once candidates complete their interviews" />
                                    </TableCell></TableRow>
                                ) : candidates.map((c, idx) => (
                                    <TableRow key={c.candidate_id} hover sx={{
                                        bgcolor: idx < 3 ? `rgba(${idx === 0 ? '255,215,0' : idx === 1 ? '192,192,192' : '205,127,50'},0.04)` : undefined,
                                        transition: 'background-color 0.2s',
                                    }}>
                                        <TableCell align="center">
                                            {c.rank && c.rank <= 3 ? (
                                                <EmojiEvents sx={{ color: medalColor(c.rank), fontSize: 20 }} />
                                            ) : null}
                                            <Typography fontWeight={600} fontSize="0.875rem">#{c.rank || idx + 1}</Typography>
                                        </TableCell>
                                        <TableCell><Typography fontWeight={600} fontSize="0.875rem">{c.full_name || 'N/A'}</Typography></TableCell>
                                        <TableCell><Chip label={c.role_applied} size="small" variant="outlined" /></TableCell>
                                        <TableCell align="center">
                                            <Typography fontWeight={700} sx={{ color: (c.overall_score || 0) >= 70 ? '#10B981' : (c.overall_score || 0) >= 50 ? '#F59E0B' : '#EF4444' }}>
                                                {c.overall_score?.toFixed(1) || '—'}
                                            </Typography>
                                        </TableCell>
                                        {['experience_score', 'skills_score', 'stability_score', 'communication_score', 'role_fit_score'].map(key => (
                                            <TableCell key={key} align="center">
                                                <Typography fontSize="0.8rem">{(c as any)[key]?.toFixed(1) || '—'}</Typography>
                                            </TableCell>
                                        ))}
                                        <TableCell><Chip label={c.status} size="small" /></TableCell>
                                        <TableCell align="center">
                                            <Tooltip title="Override Scores">
                                                <IconButton size="small" onClick={() => { setOverrideDialog(c); setOverrideScores({}); }}>
                                                    <TuneRounded fontSize="small" />
                                                </IconButton>
                                            </Tooltip>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Card>
            </Fade>

            {/* Override Dialog */}
            <Dialog open={!!overrideDialog} onClose={() => setOverrideDialog(null)} maxWidth="sm" fullWidth>
                <DialogTitle>Override Scores — {overrideDialog?.full_name}</DialogTitle>
                <DialogContent>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
                        {[{ key: 'experience', label: 'Experience (max 25)', max: 25 }, { key: 'skills', label: 'Skills (max 20)', max: 20 },
                        { key: 'stability', label: 'Stability (max 15)', max: 15 }, { key: 'communication', label: 'Communication (max 20)', max: 20 },
                        { key: 'role_fit', label: 'Role Fit (max 20)', max: 20 }].map(f => (
                            <TextField key={f.key} size="small" label={f.label} type="number"
                                value={overrideScores[f.key] || ''}
                                onChange={e => setOverrideScores({ ...overrideScores, [f.key]: e.target.value })}
                                inputProps={{ min: 0, max: f.max, step: 0.5 }} />
                        ))}
                        <TextField label="Reason for override *" multiline rows={2} value={overrideReason}
                            onChange={e => setOverrideReason(e.target.value)}
                            helperText="Required for audit trail" />
                    </Box>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setOverrideDialog(null)} disabled={overriding}>Cancel</Button>
                    <Button variant="contained" onClick={handleOverride} disabled={overriding}>
                        {overriding ? 'Applying…' : 'Apply Override'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
