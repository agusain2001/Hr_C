import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box, Card, Table, TableBody, TableCell, TableContainer, TableHead,
    TableRow, TextField, Chip, IconButton, Typography, Button,
    InputAdornment, Skeleton, Avatar, LinearProgress, Menu, MenuItem,
    Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions,
    Tooltip, Fade, useTheme, useMediaQuery, Stack, Popover, FormControl,
    InputLabel, Select, Divider, RadioGroup, FormControlLabel, Radio,
    CircularProgress, SelectChangeEvent,
} from '@mui/material';
import {
    Search, MoreVert, FilterList, Sort, PersonAdd,
    TrendingUp, CheckCircle, EventNote, Delete, Visibility,
    NavigateBefore, NavigateNext, Close, ArrowUpward, ArrowDownward,
} from '@mui/icons-material';
import { candidateAPI, dashboardAPI, schedulingAPI, interviewAPI, configAPI, extractErrorMessage } from '../services/api';
import { useToastStore } from '../store/toastStore';
import EmptyState from '../components/EmptyState';
import type { CandidateListItem } from '../types';

const STATUS_CONFIG: Record<string, { color: string; bg: string; label: string }> = {
    in_progress: { color: '#F59E0B', bg: '#FEF3C7', label: 'Screening' },
    completed: { color: '#3B82F6', bg: '#DBEAFE', label: 'Interview' },
    shortlisted: { color: '#22C55E', bg: '#DCFCE7', label: 'Shortlisted' },
    rejected: { color: '#EF4444', bg: '#FEE2E2', label: 'Rejected' },
    hired: { color: '#8B5CF6', bg: '#EDE9FE', label: 'Offer Sent' },
};

const SORT_OPTIONS = [
    { value: 'application_date', label: 'Date Applied' },
    { value: 'overall_score', label: 'AI Match Score' },
    { value: 'full_name', label: 'Name' },
    { value: 'rank', label: 'Rank' },
];

const AVATARS = [
    '#2563EB', '#7C3AED', '#059669', '#D97706', '#DC2626', '#0891B2',
];

/* ── Stat Card ── */
function StatCard({ icon, iconBg, label, value, sub, subColor }: {
    icon: React.ReactNode; iconBg: string; label: string;
    value: string | number; sub?: string; subColor?: string;
}) {
    return (
        <Card sx={{
            flex: 1, px: 2.5, py: 2, display: 'flex', alignItems: 'center', gap: 2,
            borderRadius: 3, transition: 'box-shadow 0.2s',
            '&:hover': { boxShadow: '0 4px 20px rgba(0,0,0,0.06)' },
        }}>
            <Box sx={{
                width: 44, height: 44, borderRadius: 2, display: 'flex',
                alignItems: 'center', justifyContent: 'center', bgcolor: iconBg,
            }}>
                {icon}
            </Box>
            <Box>
                <Typography variant="caption" color="text.secondary" fontWeight={500}>
                    {label}
                </Typography>
                <Typography variant="h5" fontWeight={700} color="text.primary">
                    {value}
                </Typography>
                {sub && (
                    <Typography variant="caption" sx={{ color: subColor || 'text.secondary' }}>
                        {sub}
                    </Typography>
                )}
            </Box>
        </Card>
    );
}

/* ── Score Bar ── */
function ScoreBar({ score }: { score: number | null }) {
    if (score === null || score === undefined) {
        return <Typography fontSize="0.8rem" color="text.disabled">N/A</Typography>;
    }
    const color = score >= 80 ? '#22C55E' : score >= 60 ? '#F59E0B' : '#EF4444';
    return (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 120 }}>
            <LinearProgress
                variant="determinate"
                value={score}
                sx={{
                    flex: 1, height: 6, borderRadius: 3,
                    bgcolor: `${color}22`,
                    '& .MuiLinearProgress-bar': { bgcolor: color, borderRadius: 3 },
                }}
            />
            <Typography fontWeight={600} fontSize="0.8rem" sx={{ color, minWidth: 28 }}>
                {score}
            </Typography>
        </Box>
    );
}

export default function CandidatesPage() {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const toast = useToastStore();
    const [candidates, setCandidates] = useState<CandidateListItem[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(0);
    const [rowsPerPage] = useState(5);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [deleteDialog, setDeleteDialog] = useState<string | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
    const [menuCandidateId, setMenuCandidateId] = useState<string | null>(null);
    // Stats
    const [totalApplicants, setTotalApplicants] = useState(0);
    const [shortlisted, setShortlisted] = useState(0);
    const [interviewsScheduled, setInterviewsScheduled] = useState(0);

    /* ── Filter state ── */
    const [filterAnchor, setFilterAnchor] = useState<HTMLButtonElement | null>(null);
    const [filterStatus, setFilterStatus] = useState<string[]>([]);
    const [filterRole, setFilterRole] = useState('');
    const [availableRoles, setAvailableRoles] = useState<string[]>([]);

    /* ── Sort state ── */
    const [sortAnchor, setSortAnchor] = useState<HTMLButtonElement | null>(null);
    const [sortBy, setSortBy] = useState('application_date');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

    /* ── Add Candidate dialog state ── */
    const [addOpen, setAddOpen] = useState(false);
    const [addRole, setAddRole] = useState('');
    const [addEmail, setAddEmail] = useState('');
    const [addName, setAddName] = useState('');
    const [addSubmitting, setAddSubmitting] = useState(false);

    const activeFilterCount = filterStatus.length + (filterRole ? 1 : 0);

    const fetchCandidates = useCallback(async () => {
        setLoading(true);
        try {
            const params: Record<string, unknown> = {
                page: page + 1, per_page: rowsPerPage,
                sort_by: sortBy, sort_order: sortOrder,
            };
            if (search) params.search = search;
            if (filterStatus.length > 0) params.status = filterStatus.join(',');
            if (filterRole) params.role = filterRole;
            const { data } = await candidateAPI.list(params);
            setCandidates(data.data);
            setTotal(data.total);
        } catch (err) {
            toast.error(extractErrorMessage(err));
        }
        setLoading(false);
    }, [page, rowsPerPage, search, sortBy, sortOrder, filterStatus, filterRole]);

    const fetchStats = useCallback(async () => {
        try {
            const { data } = await dashboardAPI.stats();
            setTotalApplicants(data.total_candidates || 0);
            setShortlisted(data.by_status?.shortlisted || 0);
        } catch { }
        try {
            const { data } = await schedulingAPI.listInterviews();
            setInterviewsScheduled(data.interviews?.length || 0);
        } catch { }
    }, []);

    const fetchRoles = useCallback(async () => {
        try {
            const { data } = await configAPI.getRoles();
            const roles = (data.roles || []).map((r: { role_name: string }) => r.role_name);
            setAvailableRoles(roles);
        } catch {
            setAvailableRoles(['Software Developer', 'Marketing', 'Sales', 'Data Analyst', 'HR']);
        }
    }, []);

    useEffect(() => { fetchCandidates(); }, [fetchCandidates]);
    useEffect(() => { fetchStats(); }, [fetchStats]);
    useEffect(() => { fetchRoles(); }, [fetchRoles]);

    const handleDelete = async () => {
        if (!deleteDialog) return;
        setDeleting(true);
        try {
            await candidateAPI.delete(deleteDialog);
            toast.success('Candidate deleted successfully');
            setDeleteDialog(null);
            fetchCandidates();
        } catch (err) {
            toast.error(extractErrorMessage(err));
        }
        setDeleting(false);
    };

    const handleMenuOpen = (e: React.MouseEvent<HTMLElement>, id: string) => {
        e.stopPropagation();
        setAnchorEl(e.currentTarget);
        setMenuCandidateId(id);
    };

    const handleMenuClose = () => {
        setAnchorEl(null);
        setMenuCandidateId(null);
    };

    /* ── Filter handlers ── */
    const toggleStatusFilter = (status: string) => {
        setFilterStatus(prev =>
            prev.includes(status) ? prev.filter(s => s !== status) : [...prev, status]
        );
        setPage(0);
    };

    const clearFilters = () => {
        setFilterStatus([]);
        setFilterRole('');
        setPage(0);
    };

    /* ── Sort handlers ── */
    const handleSortSelect = (field: string) => {
        if (sortBy === field) {
            setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
        } else {
            setSortBy(field);
            setSortOrder('desc');
        }
        setPage(0);
    };

    /* ── Add Candidate handler ── */
    const handleAddCandidate = async () => {
        if (!addRole.trim()) {
            toast.error('Please select a role');
            return;
        }
        setAddSubmitting(true);
        try {
            await interviewAPI.start(addRole, addEmail || undefined);
            toast.success(`New candidate added for ${addRole} role`);
            setAddOpen(false);
            setAddRole('');
            setAddEmail('');
            setAddName('');
            fetchCandidates();
            fetchStats();
        } catch (err) {
            toast.error(extractErrorMessage(err));
        }
        setAddSubmitting(false);
    };

    const totalPages = Math.ceil(total / rowsPerPage);
    const startItem = total === 0 ? 0 : page * rowsPerPage + 1;
    const endItem = Math.min((page + 1) * rowsPerPage, total);

    const isLight = theme.palette.mode === 'light';

    return (
        <Box>
            {/* Stat Cards */}
            <Fade in timeout={400}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 3 }}>
                    <StatCard
                        icon={<TrendingUp sx={{ color: '#2563EB' }} />}
                        iconBg={isLight ? '#DBEAFE' : 'rgba(37,99,235,0.2)'}
                        label="Total Applicants"
                        value={totalApplicants.toLocaleString()}
                        sub="↗ 12% from last month"
                        subColor="#22C55E"
                    />
                    <StatCard
                        icon={<CheckCircle sx={{ color: '#22C55E' }} />}
                        iconBg={isLight ? '#DCFCE7' : 'rgba(34,197,94,0.2)'}
                        label="Shortlisted"
                        value={shortlisted}
                        sub="↗ 5% qualification rate"
                        subColor="#22C55E"
                    />
                    <StatCard
                        icon={<EventNote sx={{ color: '#F59E0B' }} />}
                        iconBg={isLight ? '#FEF3C7' : 'rgba(245,158,11,0.2)'}
                        label="Interviews Scheduled"
                        value={interviewsScheduled}
                        sub="Next interview in 45 mins"
                        subColor="text.secondary"
                    />
                </Stack>
            </Fade>

            {/* Search & Actions Bar */}
            <Fade in timeout={500}>
                <Box sx={{
                    display: 'flex', gap: 1.5, mb: 2.5, alignItems: 'center',
                    flexWrap: 'wrap',
                }}>
                    <TextField
                        size="small"
                        placeholder="Search by name, role, or skill..."
                        value={search}
                        onChange={e => { setSearch(e.target.value); setPage(0); }}
                        sx={{
                            flex: 1, minWidth: { xs: '100%', sm: 300 },
                            '& .MuiOutlinedInput-root': {
                                borderRadius: 2,
                                bgcolor: 'background.paper',
                            },
                        }}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <Search sx={{ color: 'text.secondary', fontSize: 20 }} />
                                </InputAdornment>
                            ),
                        }}
                    />
                    <Box sx={{ display: 'flex', gap: 1, ml: { sm: 'auto' } }}>
                        {/* Filter Button */}
                        <Button
                            variant="outlined"
                            size="small"
                            startIcon={<FilterList />}
                            onClick={(e) => setFilterAnchor(e.currentTarget)}
                            sx={{
                                borderRadius: 2, textTransform: 'none',
                                borderColor: activeFilterCount > 0 ? 'primary.main' : 'divider',
                                color: activeFilterCount > 0 ? 'primary.main' : 'text.primary',
                                bgcolor: activeFilterCount > 0
                                    ? isLight ? 'rgba(37,99,235,0.06)' : 'rgba(59,130,246,0.1)'
                                    : 'transparent',
                            }}
                            endIcon={activeFilterCount > 0 ? (
                                <Chip label={activeFilterCount} size="small" color="primary"
                                    sx={{ height: 18, fontSize: '0.65rem', fontWeight: 700 }} />
                            ) : undefined}
                        >
                            Filter
                        </Button>

                        {/* Sort Button */}
                        <Button
                            variant="outlined"
                            size="small"
                            startIcon={<Sort />}
                            onClick={(e) => setSortAnchor(e.currentTarget)}
                            sx={{
                                borderRadius: 2, textTransform: 'none',
                                borderColor: sortBy !== 'application_date' ? 'primary.main' : 'divider',
                                color: sortBy !== 'application_date' ? 'primary.main' : 'text.primary',
                            }}
                        >
                            Sort
                        </Button>

                        {/* Add Candidate Button */}
                        <Button
                            variant="contained"
                            size="small"
                            startIcon={<PersonAdd />}
                            onClick={() => setAddOpen(true)}
                            sx={{ borderRadius: 2, textTransform: 'none' }}
                        >
                            Add Candidate
                        </Button>
                    </Box>
                </Box>
            </Fade>

            {/* Active filter chips */}
            {activeFilterCount > 0 && (
                <Fade in>
                    <Box sx={{ display: 'flex', gap: 0.5, mb: 2, flexWrap: 'wrap', alignItems: 'center' }}>
                        <Typography variant="caption" color="text.secondary" sx={{ mr: 0.5 }}>
                            Active filters:
                        </Typography>
                        {filterStatus.map(s => {
                            const cfg = STATUS_CONFIG[s];
                            return (
                                <Chip key={s} label={cfg?.label || s} size="small"
                                    onDelete={() => toggleStatusFilter(s)}
                                    sx={{
                                        bgcolor: isLight ? cfg?.bg : `${cfg?.color}22`,
                                        color: cfg?.color, fontWeight: 600, fontSize: '0.7rem',
                                    }} />
                            );
                        })}
                        {filterRole && (
                            <Chip label={`Role: ${filterRole}`} size="small"
                                onDelete={() => { setFilterRole(''); setPage(0); }}
                                sx={{ fontWeight: 600, fontSize: '0.7rem' }} />
                        )}
                        <Button size="small" onClick={clearFilters}
                            sx={{ textTransform: 'none', fontSize: '0.7rem', ml: 0.5 }}>
                            Clear all
                        </Button>
                    </Box>
                </Fade>
            )}

            {/* Table */}
            <Fade in timeout={600}>
                <Card sx={{ overflow: 'hidden' }}>
                    <TableContainer sx={{ overflowX: 'auto' }}>
                        <Table sx={{ minWidth: 800 }}>
                            <TableHead>
                                <TableRow>
                                    <TableCell sx={{ fontWeight: 700, width: 40 }} />
                                    <TableCell sx={{ fontWeight: 700 }}>Candidate</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>Role</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>AI Match Score</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>Date Applied</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }} align="center">Actions</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {loading ? (
                                    [...Array(5)].map((_, i) => (
                                        <TableRow key={i}>
                                            {[...Array(7)].map((_, j) => (
                                                <TableCell key={j}><Skeleton variant="rounded" height={24} /></TableCell>
                                            ))}
                                        </TableRow>
                                    ))
                                ) : candidates.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={7} sx={{ py: 8, border: 0 }}>
                                            <EmptyState
                                                variant={search ? 'search' : 'empty'}
                                                title={search ? 'No matches found' : 'No candidates yet'}
                                                subtitle={search
                                                    ? 'Try adjusting your search query'
                                                    : 'Candidates will appear here after completing interviews'}
                                            />
                                        </TableCell>
                                    </TableRow>
                                ) : candidates.map((c, idx) => {
                                    const initials = c.full_name
                                        ? c.full_name.split(' ').map(n => n[0]).join('').slice(0, 2)
                                        : '?';
                                    const avatarColor = AVATARS[idx % AVATARS.length];
                                    const status = STATUS_CONFIG[c.status] || {
                                        color: '#64748B', bg: '#F1F5F9', label: c.status,
                                    };
                                    return (
                                        <Fade key={c.id} in timeout={300 + idx * 50}>
                                            <TableRow
                                                hover
                                                sx={{
                                                    cursor: 'pointer',
                                                    transition: 'background-color 0.2s',
                                                    '&:hover': {
                                                        bgcolor: isLight
                                                            ? 'rgba(37,99,235,0.03)'
                                                            : 'rgba(59,130,246,0.06)',
                                                    },
                                                    '&:last-child td': { borderBottom: 0 },
                                                }}
                                                onClick={() => navigate(`/candidates/${c.id}`)}
                                            >
                                                {/* Checkbox placeholder */}
                                                <TableCell sx={{ width: 40, pr: 0 }}>
                                                    <Box
                                                        sx={{
                                                            width: 18, height: 18, borderRadius: '4px',
                                                            border: 2,
                                                            borderColor: isLight ? '#CBD5E1' : 'rgba(255,255,255,0.2)',
                                                        }}
                                                    />
                                                </TableCell>

                                                {/* Candidate */}
                                                <TableCell>
                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                                        <Avatar sx={{
                                                            width: 38, height: 38,
                                                            bgcolor: avatarColor,
                                                            fontSize: '0.8rem', fontWeight: 600,
                                                        }}>
                                                            {initials}
                                                        </Avatar>
                                                        <Box>
                                                            <Typography fontWeight={600} fontSize="0.875rem" color="text.primary">
                                                                {c.full_name || '—'}
                                                            </Typography>
                                                            <Typography fontSize="0.75rem" color="text.secondary">
                                                                {c.email || '—'}
                                                            </Typography>
                                                        </Box>
                                                    </Box>
                                                </TableCell>

                                                {/* Role */}
                                                <TableCell>
                                                    <Typography fontSize="0.85rem" color="text.primary">
                                                        {c.role_applied}
                                                    </Typography>
                                                </TableCell>

                                                {/* AI Match Score */}
                                                <TableCell>
                                                    <ScoreBar score={c.overall_score} />
                                                </TableCell>

                                                {/* Status */}
                                                <TableCell>
                                                    <Chip
                                                        label={status.label}
                                                        size="small"
                                                        sx={{
                                                            bgcolor: isLight ? status.bg : `${status.color}22`,
                                                            color: status.color,
                                                            fontWeight: 600,
                                                            fontSize: '0.75rem',
                                                            border: 'none',
                                                        }}
                                                    />
                                                </TableCell>

                                                {/* Date Applied */}
                                                <TableCell>
                                                    <Typography fontSize="0.8rem" color="text.secondary">
                                                        {c.application_date
                                                            ? new Date(c.application_date).toLocaleDateString('en-US', {
                                                                year: 'numeric', month: 'short', day: 'numeric',
                                                            })
                                                            : '—'}
                                                    </Typography>
                                                </TableCell>

                                                {/* Actions */}
                                                <TableCell align="center" onClick={e => e.stopPropagation()}>
                                                    <IconButton
                                                        size="small"
                                                        onClick={(e) => handleMenuOpen(e, c.id)}
                                                        sx={{ color: 'text.secondary' }}
                                                    >
                                                        <MoreVert fontSize="small" />
                                                    </IconButton>
                                                </TableCell>
                                            </TableRow>
                                        </Fade>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </TableContainer>

                    {/* Custom Pagination */}
                    {total > 0 && (
                        <Box sx={{
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                            px: 2.5, py: 1.5, borderTop: 1, borderColor: 'divider',
                            flexWrap: 'wrap', gap: 1,
                        }}>
                            <Typography variant="body2" color="text.secondary">
                                Showing {startItem} to {endItem} of {total.toLocaleString()} results
                            </Typography>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                <Button
                                    size="small"
                                    disabled={page === 0}
                                    onClick={() => setPage(p => p - 1)}
                                    sx={{ minWidth: 'auto', textTransform: 'none', color: 'text.secondary' }}
                                >
                                    Previous
                                </Button>
                                {Array.from({ length: Math.min(totalPages, 3) }, (_, i) => (
                                    <Button
                                        key={i}
                                        size="small"
                                        variant={page === i ? 'contained' : 'text'}
                                        onClick={() => setPage(i)}
                                        sx={{
                                            minWidth: 32, height: 32, borderRadius: 1.5,
                                            fontSize: '0.8rem',
                                            ...(page !== i && { color: 'text.secondary' }),
                                        }}
                                    >
                                        {i + 1}
                                    </Button>
                                ))}
                                {totalPages > 3 && (
                                    <Typography variant="body2" color="text.secondary" sx={{ px: 0.5 }}>…</Typography>
                                )}
                                <Button
                                    size="small"
                                    disabled={page >= totalPages - 1}
                                    onClick={() => setPage(p => p + 1)}
                                    sx={{ minWidth: 'auto', textTransform: 'none', color: 'text.secondary' }}
                                >
                                    Next
                                </Button>
                            </Box>
                        </Box>
                    )}
                </Card>
            </Fade>

            {/* Actions Menu */}
            <Menu
                anchorEl={anchorEl}
                open={!!anchorEl}
                onClose={handleMenuClose}
                transformOrigin={{ horizontal: 'right', vertical: 'top' }}
                anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
                slotProps={{
                    paper: {
                        sx: { borderRadius: 2, minWidth: 160, boxShadow: '0 4px 20px rgba(0,0,0,0.12)' },
                    },
                }}
            >
                <MenuItem onClick={() => {
                    if (menuCandidateId) navigate(`/candidates/${menuCandidateId}`);
                    handleMenuClose();
                }}>
                    <Visibility fontSize="small" sx={{ mr: 1.5, color: 'text.secondary' }} />
                    View Profile
                </MenuItem>
                <MenuItem onClick={() => {
                    if (menuCandidateId) { setDeleteDialog(menuCandidateId); }
                    handleMenuClose();
                }} sx={{ color: 'error.main' }}>
                    <Delete fontSize="small" sx={{ mr: 1.5 }} />
                    Delete
                </MenuItem>
            </Menu>

            {/* Delete Dialog */}
            <Dialog open={!!deleteDialog} onClose={() => setDeleteDialog(null)} maxWidth="xs" fullWidth
                PaperProps={{ sx: { borderRadius: 3 } }}>
                <DialogTitle sx={{ pb: 1 }}>⚠️ Delete Candidate?</DialogTitle>
                <DialogContent>
                    <DialogContentText>
                        This will permanently remove the candidate and all their interview data. This action cannot be undone.
                    </DialogContentText>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setDeleteDialog(null)} disabled={deleting}
                        sx={{ borderRadius: 2 }}>Cancel</Button>
                    <Button onClick={handleDelete} color="error" variant="contained" disabled={deleting}
                        sx={{ borderRadius: 2 }}>
                        {deleting ? 'Deleting…' : 'Delete'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* ─── Filter Popover ─── */}
            <Popover
                open={Boolean(filterAnchor)}
                anchorEl={filterAnchor}
                onClose={() => setFilterAnchor(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                transformOrigin={{ vertical: 'top', horizontal: 'left' }}
                slotProps={{
                    paper: {
                        sx: {
                            width: 300, borderRadius: 3, mt: 1, p: 2.5,
                            border: 1, borderColor: 'divider',
                            boxShadow: isLight
                                ? '0 10px 40px rgba(0,0,0,0.1)'
                                : '0 10px 40px rgba(0,0,0,0.4)',
                        },
                    },
                }}
            >
                {/* Header */}
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                    <Typography variant="subtitle1" fontWeight={700}>Filters</Typography>
                    {activeFilterCount > 0 && (
                        <Button size="small" onClick={clearFilters}
                            sx={{ textTransform: 'none', fontSize: '0.75rem' }}>
                            Clear all
                        </Button>
                    )}
                </Box>

                {/* Status filter */}
                <Typography variant="caption" fontWeight={600} color="text.secondary"
                    sx={{ textTransform: 'uppercase', letterSpacing: 0.5, mb: 1, display: 'block' }}>
                    Status
                </Typography>
                <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mb: 2.5 }}>
                    {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
                        <Chip
                            key={key}
                            label={cfg.label}
                            size="small"
                            onClick={() => toggleStatusFilter(key)}
                            sx={{
                                fontWeight: 600, fontSize: '0.7rem', cursor: 'pointer',
                                bgcolor: filterStatus.includes(key)
                                    ? cfg.color
                                    : isLight ? cfg.bg : `${cfg.color}22`,
                                color: filterStatus.includes(key)
                                    ? '#fff'
                                    : cfg.color,
                                border: filterStatus.includes(key) ? `2px solid ${cfg.color}` : '2px solid transparent',
                                transition: 'all 0.2s',
                                '&:hover': {
                                    bgcolor: filterStatus.includes(key)
                                        ? cfg.color
                                        : isLight ? `${cfg.color}30` : `${cfg.color}40`,
                                },
                            }}
                        />
                    ))}
                </Box>

                {/* Role filter */}
                <Typography variant="caption" fontWeight={600} color="text.secondary"
                    sx={{ textTransform: 'uppercase', letterSpacing: 0.5, mb: 1, display: 'block' }}>
                    Role
                </Typography>
                <FormControl fullWidth size="small">
                    <Select
                        value={filterRole}
                        onChange={(e: SelectChangeEvent) => { setFilterRole(e.target.value); setPage(0); }}
                        displayEmpty
                        sx={{ borderRadius: 2, fontSize: '0.85rem' }}
                    >
                        <MenuItem value="">
                            <Typography color="text.secondary" fontSize="0.85rem">All Roles</Typography>
                        </MenuItem>
                        {availableRoles.map(r => (
                            <MenuItem key={r} value={r}>{r}</MenuItem>
                        ))}
                    </Select>
                </FormControl>
            </Popover>

            {/* ─── Sort Popover ─── */}
            <Popover
                open={Boolean(sortAnchor)}
                anchorEl={sortAnchor}
                onClose={() => setSortAnchor(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                transformOrigin={{ vertical: 'top', horizontal: 'left' }}
                slotProps={{
                    paper: {
                        sx: {
                            width: 260, borderRadius: 3, mt: 1, py: 1,
                            border: 1, borderColor: 'divider',
                            boxShadow: isLight
                                ? '0 10px 40px rgba(0,0,0,0.1)'
                                : '0 10px 40px rgba(0,0,0,0.4)',
                        },
                    },
                }}
            >
                <Box sx={{ px: 2, py: 1 }}>
                    <Typography variant="subtitle2" fontWeight={700}>Sort by</Typography>
                </Box>
                <Divider />
                {SORT_OPTIONS.map(opt => (
                    <MenuItem
                        key={opt.value}
                        selected={sortBy === opt.value}
                        onClick={() => { handleSortSelect(opt.value); setSortAnchor(null); }}
                        sx={{
                            py: 1, px: 2, display: 'flex', justifyContent: 'space-between',
                            borderRadius: 0,
                            '&.Mui-selected': {
                                bgcolor: isLight ? 'rgba(37,99,235,0.06)' : 'rgba(59,130,246,0.1)',
                            },
                        }}
                    >
                        <Typography fontSize="0.85rem">{opt.label}</Typography>
                        {sortBy === opt.value && (
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.3, color: 'primary.main' }}>
                                {sortOrder === 'asc'
                                    ? <ArrowUpward sx={{ fontSize: 16 }} />
                                    : <ArrowDownward sx={{ fontSize: 16 }} />
                                }
                                <Typography fontSize="0.7rem" color="primary.main" fontWeight={600}>
                                    {sortOrder === 'asc' ? 'ASC' : 'DESC'}
                                </Typography>
                            </Box>
                        )}
                    </MenuItem>
                ))}
                <Divider sx={{ my: 0.5 }} />
                <MenuItem
                    onClick={() => { setSortBy('application_date'); setSortOrder('desc'); setPage(0); setSortAnchor(null); }}
                    sx={{ py: 1, px: 2, color: 'text.secondary', fontSize: '0.8rem' }}
                >
                    Reset to default
                </MenuItem>
            </Popover>

            {/* ─── Add Candidate Dialog ─── */}
            <Dialog open={addOpen} onClose={() => setAddOpen(false)} maxWidth="sm" fullWidth
                PaperProps={{ sx: { borderRadius: 3 } }}>
                <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <PersonAdd sx={{ color: 'primary.main' }} />
                        <Typography variant="h6" fontWeight={700}>Add New Candidate</Typography>
                    </Box>
                    <IconButton size="small" onClick={() => setAddOpen(false)}>
                        <Close />
                    </IconButton>
                </DialogTitle>
                <DialogContent dividers>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                        Start a new AI interview session for a candidate. The interview link will be generated automatically.
                    </Typography>

                    <Stack spacing={2.5}>
                        <FormControl fullWidth size="small" required>
                            <InputLabel>Role</InputLabel>
                            <Select
                                value={addRole}
                                label="Role"
                                onChange={(e: SelectChangeEvent) => setAddRole(e.target.value)}
                                sx={{ borderRadius: 2 }}
                            >
                                {availableRoles.map(r => (
                                    <MenuItem key={r} value={r}>{r}</MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        <TextField
                            fullWidth size="small" label="Candidate Email (optional)"
                            type="email" value={addEmail}
                            onChange={e => setAddEmail(e.target.value)}
                            placeholder="candidate@example.com"
                            sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                            helperText="If provided, the candidate will receive an email invitation"
                        />

                        <TextField
                            fullWidth size="small" label="Candidate Name (optional)"
                            value={addName} onChange={e => setAddName(e.target.value)}
                            placeholder="John Doe"
                            sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                        />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, py: 2 }}>
                    <Button onClick={() => setAddOpen(false)} disabled={addSubmitting}
                        sx={{ borderRadius: 2, textTransform: 'none' }}>
                        Cancel
                    </Button>
                    <Button
                        onClick={handleAddCandidate}
                        variant="contained"
                        disabled={addSubmitting || !addRole}
                        startIcon={addSubmitting ? <CircularProgress size={16} color="inherit" /> : <PersonAdd />}
                        sx={{ borderRadius: 2, textTransform: 'none', minWidth: 140 }}
                    >
                        {addSubmitting ? 'Creating…' : 'Start Interview'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
