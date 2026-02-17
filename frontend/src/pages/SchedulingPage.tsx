import { useEffect, useState, useMemo } from 'react';
import {
    Box, Card, Grid, Typography, Button, Chip, Paper,
    Dialog, DialogTitle, DialogContent, DialogActions, TextField,
    Select, MenuItem, FormControl, InputLabel, Skeleton,
    IconButton, useTheme, useMediaQuery, Stack, Stepper, Step, StepLabel,
} from '@mui/material';
import {
    NavigateBefore, NavigateNext, AccessTime, CheckCircle,
    Videocam, Person, Schedule,
} from '@mui/icons-material';
import { schedulingAPI, candidateAPI } from '../services/api';
import type { InterviewSlot, ScheduledInterview, CandidateListItem } from '../types';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MORNING_SLOTS = ['09:00 AM', '09:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM'];
const AFTERNOON_SLOTS = ['01:00 PM', '01:30 PM', '02:00 PM', '02:30 PM', '03:00 PM', '03:30 PM'];

function getDaysInMonth(year: number, month: number) {
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const days: (number | null)[] = [];
    const startDow = (firstDay.getDay() + 6) % 7; // Mon = 0
    for (let i = 0; i < startDow; i++) days.push(null);
    for (let d = 1; d <= lastDay.getDate(); d++) days.push(d);
    return days;
}

export default function SchedulingPage() {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));
    const isLight = theme.palette.mode === 'light';

    const [_slots, setSlots] = useState<InterviewSlot[]>([]);
    const [_interviews, setInterviews] = useState<ScheduledInterview[]>([]);
    const [candidates, setCandidates] = useState<CandidateListItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedCandidateId, setSelectedCandidateId] = useState<string>('');

    // Calendar state
    const today = new Date();
    const [calYear, setCalYear] = useState(today.getFullYear());
    const [calMonth, setCalMonth] = useState(today.getMonth());
    const [selectedDay, setSelectedDay] = useState<number | null>(today.getDate());
    const [selectedSlot, setSelectedSlot] = useState<string | null>(null);

    // New slot dialog
    const [createOpen, setCreateOpen] = useState(false);
    const [newDate, setNewDate] = useState('');
    const [newStart, setNewStart] = useState('');
    const [newEnd, setNewEnd] = useState('');

    const [bookOpen, setBookOpen] = useState(false);
    const [bookCandidate, setBookCandidate] = useState('');

    const calDays = useMemo(() => getDaysInMonth(calYear, calMonth), [calYear, calMonth]);
    const monthName = new Date(calYear, calMonth).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

    const selectedDateStr = selectedDay
        ? new Date(calYear, calMonth, selectedDay).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
        : '';

    const selectedCandidate = candidates.find(c => c.id === selectedCandidateId) || null;
    const matchScore = selectedCandidate?.overall_score ?? null;
    const matchLabel = matchScore !== null
        ? matchScore >= 80 ? 'Strong candidate match for this role based on skills and experience'
            : matchScore >= 60 ? 'Good potential match — worth further evaluation'
                : 'Candidate may need additional screening'
        : 'Select a candidate to view match score';

    useEffect(() => {
        setLoading(true);
        Promise.all([
            schedulingAPI.getSlots(),
            schedulingAPI.listInterviews(),
            candidateAPI.list({ per_page: 50 }),
        ]).then(([s, i, c]) => {
            setSlots(s.data.slots || s.data || []);
            setInterviews(i.data.interviews || i.data || []);
            setCandidates(c.data.data || []);
        }).catch(() => { }).finally(() => setLoading(false));
    }, []);

    const handleCreateSlot = async () => {
        try {
            await schedulingAPI.createSlots([{ date: newDate, start_time: newStart, end_time: newEnd }]);
            setCreateOpen(false);
            const { data } = await schedulingAPI.getSlots();
            setSlots(data.slots || data || []);
        } catch { }
    };

    const handleBookSlot = async () => {
        try {
            await schedulingAPI.bookSlot(selectedSlot || '', bookCandidate);
            setBookOpen(false);
            const [s, i] = await Promise.all([schedulingAPI.getSlots(), schedulingAPI.listInterviews()]);
            setSlots(s.data.slots || s.data || []);
            setInterviews(i.data.interviews || i.data || []);
        } catch { }
    };

    const prevMonth = () => {
        if (calMonth === 0) { setCalMonth(11); setCalYear(y => y - 1); }
        else setCalMonth(m => m - 1);
        setSelectedDay(null);
        setSelectedSlot(null);
    };
    const nextMonth = () => {
        if (calMonth === 11) { setCalMonth(0); setCalYear(y => y + 1); }
        else setCalMonth(m => m + 1);
        setSelectedDay(null);
        setSelectedSlot(null);
    };

    if (loading) return (
        <Box>
            <Skeleton variant="rounded" height={60} sx={{ mb: 3, borderRadius: 3 }} />
            <Grid container spacing={3}>
                <Grid size={{ xs: 12, md: 3 }}><Skeleton variant="rounded" height={400} sx={{ borderRadius: 3 }} /></Grid>
                <Grid size={{ xs: 12, md: 5 }}><Skeleton variant="rounded" height={400} sx={{ borderRadius: 3 }} /></Grid>
                <Grid size={{ xs: 12, md: 4 }}><Skeleton variant="rounded" height={400} sx={{ borderRadius: 3 }} /></Grid>
            </Grid>
        </Box>
    );

    return (
        <Box>
            {/* Stepper */}
            <Card sx={{ p: 2, mb: 3 }}>
                <Stepper activeStep={1} alternativeLabel={isMobile}>
                    <Step completed>
                        <StepLabel
                            StepIconComponent={() => (
                                <Box sx={{
                                    width: 28, height: 28, borderRadius: '50%', bgcolor: '#22C55E',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                }}>
                                    <CheckCircle sx={{ color: '#fff', fontSize: 18 }} />
                                </Box>
                            )}
                        >
                            <Typography fontSize="0.8rem" fontWeight={600}>Screening</Typography>
                        </StepLabel>
                    </Step>
                    <Step>
                        <StepLabel
                            StepIconComponent={() => (
                                <Box sx={{
                                    width: 28, height: 28, borderRadius: '50%', bgcolor: 'primary.main',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    color: '#fff', fontWeight: 700, fontSize: '0.75rem',
                                }}>
                                    2
                                </Box>
                            )}
                        >
                            <Typography fontSize="0.8rem" fontWeight={600} color="primary.main">Scheduling</Typography>
                        </StepLabel>
                    </Step>
                    <Step>
                        <StepLabel
                            StepIconComponent={() => (
                                <Box sx={{
                                    width: 28, height: 28, borderRadius: '50%',
                                    bgcolor: isLight ? '#E2E8F0' : 'rgba(255,255,255,0.1)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    color: 'text.secondary', fontWeight: 700, fontSize: '0.75rem',
                                }}>
                                    3
                                </Box>
                            )}
                        >
                            <Typography fontSize="0.8rem" color="text.secondary">Confirm</Typography>
                        </StepLabel>
                    </Step>
                </Stepper>
            </Card>

            {/* 3-panel layout */}
            <Grid container spacing={3}>
                {/* Left Panel */}
                <Grid size={{ xs: 12, md: 3 }}>
                    {/* Candidate Selector */}
                    <Card sx={{ p: 2.5, mb: 2 }}>
                        <FormControl fullWidth size="small" sx={{ mb: 2 }}>
                            <InputLabel>Select Candidate</InputLabel>
                            <Select value={selectedCandidateId} label="Select Candidate"
                                onChange={e => setSelectedCandidateId(e.target.value)}>
                                {candidates.map(c => (
                                    <MenuItem key={c.id} value={c.id}>
                                        {c.full_name || 'Unknown'} — {c.role_applied}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        {selectedCandidate ? (
                            <>
                                <Chip label={selectedCandidate.status?.replace('_', ' ').toUpperCase() || 'N/A'}
                                    size="small"
                                    sx={{
                                        bgcolor: selectedCandidate.status === 'shortlisted' ? '#DCFCE7'
                                            : selectedCandidate.status === 'hired' ? '#DBEAFE'
                                                : selectedCandidate.status === 'rejected' ? '#FEE2E2'
                                                    : '#F3F4F6',
                                        color: selectedCandidate.status === 'shortlisted' ? '#16A34A'
                                            : selectedCandidate.status === 'hired' ? '#2563EB'
                                                : selectedCandidate.status === 'rejected' ? '#DC2626'
                                                    : '#6B7280',
                                        fontWeight: 600, mb: 2,
                                    }} />
                                <Typography variant="h6" fontWeight={700}>
                                    {selectedCandidate.role_applied}
                                </Typography>
                                <Typography variant="body2" color="text.secondary" gutterBottom>
                                    {selectedCandidate.full_name || 'Unknown Candidate'}
                                </Typography>
                                <Stack spacing={1.5} sx={{ mt: 2 }}>
                                    <InfoItem icon={<AccessTime fontSize="small" />}
                                        label="Applied" value={new Date(selectedCandidate.application_date).toLocaleDateString()} />
                                    <InfoItem icon={<Person fontSize="small" />}
                                        label="Email" value={selectedCandidate.email || 'N/A'} />
                                    {selectedCandidate.rank && (
                                        <InfoItem icon={<Videocam fontSize="small" />}
                                            label="Rank" value={`#${selectedCandidate.rank}`} />
                                    )}
                                </Stack>
                            </>
                        ) : (
                            <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>
                                Select a candidate above to view their details
                            </Typography>
                        )}
                    </Card>

                    {/* AI Match Summary */}
                    <Card sx={{
                        p: 2.5, mb: 2,
                        background: isLight
                            ? 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)'
                            : 'linear-gradient(135deg, #4C1D95 0%, #5B21B6 100%)',
                        color: '#fff',
                    }}>
                        <Typography variant="subtitle2" fontWeight={700} gutterBottom>AI Match Summary</Typography>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
                            <Typography variant="h3" fontWeight={800}>
                                {matchScore !== null ? Math.round(matchScore) : '—'}
                            </Typography>
                            <Typography variant="body2" sx={{ opacity: 0.8 }}>/ 100 Match Score</Typography>
                        </Box>
                        <Typography variant="caption" sx={{ opacity: 0.75 }}>
                            {matchLabel}
                        </Typography>
                    </Card>

                    {/* Create Slot Button */}
                    <Button fullWidth variant="outlined" onClick={() => setCreateOpen(true)}
                        startIcon={<Schedule />}
                        sx={{ borderRadius: 2, textTransform: 'none', mb: 2 }}>
                        Create New Slot
                    </Button>

                    {/* Calendar Connect */}
                    <Card sx={{
                        p: 2, textAlign: 'center',
                        bgcolor: isLight ? '#FFF7ED' : 'rgba(245,158,11,0.08)',
                        border: 1, borderColor: isLight ? '#FED7AA' : 'rgba(245,158,11,0.2)',
                    }}>
                        <Typography variant="body2" fontWeight={600} gutterBottom>Avoid Conflicts</Typography>
                        <Typography variant="caption" color="text.secondary" display="block" mb={1.5}>
                            Connect your calendar to automatically check availability
                        </Typography>
                        <Button size="small" variant="outlined"
                            sx={{ borderRadius: 2, textTransform: 'none', fontSize: '0.75rem' }}>
                            Connect Google Calendar
                        </Button>
                    </Card>
                </Grid>

                {/* Center: Calendar */}
                <Grid size={{ xs: 12, md: 5 }}>
                    <Card sx={{ p: 2.5 }}>
                        {/* Month navigation */}
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                            <IconButton size="small" onClick={prevMonth}><NavigateBefore /></IconButton>
                            <Typography fontWeight={600}>{monthName}</Typography>
                            <IconButton size="small" onClick={nextMonth}><NavigateNext /></IconButton>
                        </Box>

                        {/* Day headers */}
                        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.5, mb: 1 }}>
                            {DAYS.map(d => (
                                <Typography key={d} variant="caption" fontWeight={600} textAlign="center"
                                    color="text.secondary" sx={{ py: 0.5 }}>
                                    {d}
                                </Typography>
                            ))}
                        </Box>

                        {/* Calendar grid */}
                        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.5 }}>
                            {calDays.map((day, idx) => {
                                if (day === null) return <Box key={`e-${idx}`} />;
                                const isToday = day === today.getDate() && calMonth === today.getMonth() && calYear === today.getFullYear();
                                const isSelected = day === selectedDay;
                                const isPast = new Date(calYear, calMonth, day) < new Date(today.getFullYear(), today.getMonth(), today.getDate());
                                return (
                                    <Box
                                        key={day}
                                        onClick={() => !isPast && setSelectedDay(day)}
                                        sx={{
                                            py: 1, textAlign: 'center', borderRadius: 2,
                                            cursor: isPast ? 'default' : 'pointer',
                                            bgcolor: isSelected ? 'primary.main'
                                                : isToday ? (isLight ? '#EFF6FF' : 'rgba(37,99,235,0.15)')
                                                    : 'transparent',
                                            color: isSelected ? '#fff' : isPast ? (isLight ? '#CBD5E1' : 'rgba(255,255,255,0.3)') : 'text.primary',
                                            fontWeight: isToday || isSelected ? 700 : 400,
                                            fontSize: '0.85rem',
                                            transition: 'all 0.2s',
                                            '&:hover': !isPast && !isSelected ? {
                                                bgcolor: isLight ? '#F1F5F9' : 'rgba(255,255,255,0.06)',
                                            } : {},
                                        }}
                                    >
                                        {day}
                                    </Box>
                                );
                            })}
                        </Box>
                    </Card>
                </Grid>

                {/* Right: Time Slots */}
                <Grid size={{ xs: 12, md: 4 }}>
                    <Card sx={{ p: 2.5 }}>
                        <Typography fontWeight={600} gutterBottom>
                            {selectedDay ? selectedDateStr : 'Select a date'}
                        </Typography>

                        {selectedDay && (
                            <>
                                {/* Morning */}
                                <Typography variant="caption" fontWeight={600} color="text.secondary"
                                    sx={{ display: 'block', mt: 2, mb: 1 }}>
                                    ☀️ Morning
                                </Typography>
                                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1 }}>
                                    {MORNING_SLOTS.map(slot => (
                                        <SlotButton
                                            key={slot} slot={slot}
                                            selected={selectedSlot === slot}
                                            onClick={() => setSelectedSlot(selectedSlot === slot ? null : slot)}
                                            isLight={isLight}
                                        />
                                    ))}
                                </Box>

                                {/* Afternoon */}
                                <Typography variant="caption" fontWeight={600} color="text.secondary"
                                    sx={{ display: 'block', mt: 2.5, mb: 1 }}>
                                    🌆 Afternoon
                                </Typography>
                                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1 }}>
                                    {AFTERNOON_SLOTS.map(slot => (
                                        <SlotButton
                                            key={slot} slot={slot}
                                            selected={selectedSlot === slot}
                                            onClick={() => setSelectedSlot(selectedSlot === slot ? null : slot)}
                                            isLight={isLight}
                                        />
                                    ))}
                                </Box>
                            </>
                        )}
                    </Card>
                </Grid>
            </Grid>

            {/* Bottom action bar */}
            {selectedSlot && selectedDay && (
                <Card sx={{
                    mt: 3, p: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    flexWrap: 'wrap', gap: 2,
                }}>
                    <Box>
                        <Typography variant="body2" color="text.secondary">Selected Slot</Typography>
                        <Typography fontWeight={700}>
                            {selectedDateStr} at {selectedSlot}
                        </Typography>
                    </Box>
                    <Stack direction="row" gap={1}>
                        <Button variant="outlined" onClick={() => { setSelectedSlot(null); }}
                            sx={{ borderRadius: 2, textTransform: 'none' }}>
                            Cancel
                        </Button>
                        <Button variant="contained" color="primary"
                            onClick={() => { setBookOpen(true); }}
                            sx={{ borderRadius: 2, textTransform: 'none' }}>
                            Schedule Interview
                        </Button>
                    </Stack>
                </Card>
            )}

            {/* Create Slot Dialog */}
            <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="xs" fullWidth
                PaperProps={{ sx: { borderRadius: 3 } }}>
                <DialogTitle>Create Interview Slot</DialogTitle>
                <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
                    <TextField label="Date" type="date" value={newDate} onChange={e => setNewDate(e.target.value)}
                        InputLabelProps={{ shrink: true }} size="small" />
                    <TextField label="Start Time" type="time" value={newStart} onChange={e => setNewStart(e.target.value)}
                        InputLabelProps={{ shrink: true }} size="small" />
                    <TextField label="End Time" type="time" value={newEnd} onChange={e => setNewEnd(e.target.value)}
                        InputLabelProps={{ shrink: true }} size="small" />
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setCreateOpen(false)} sx={{ borderRadius: 2 }}>Cancel</Button>
                    <Button variant="contained" onClick={handleCreateSlot}
                        disabled={!newDate || !newStart || !newEnd}
                        sx={{
                            borderRadius: 2, bgcolor: 'primary.main', color: '#fff',
                            '&:hover': { bgcolor: 'primary.dark' },
                        }}>Create</Button>
                </DialogActions>
            </Dialog>

            {/* Book Slot Dialog */}
            <Dialog open={bookOpen} onClose={() => setBookOpen(false)} maxWidth="xs" fullWidth
                PaperProps={{ sx: { borderRadius: 3 } }}>
                <DialogTitle>Schedule Interview</DialogTitle>
                <DialogContent sx={{ mt: 1 }}>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                        {selectedDateStr} at {selectedSlot}
                    </Typography>
                    <FormControl fullWidth size="small" sx={{ mt: 2 }}>
                        <InputLabel>Select Candidate</InputLabel>
                        <Select value={bookCandidate} label="Select Candidate"
                            onChange={e => setBookCandidate(e.target.value)}>
                            {candidates.map(c => (
                                <MenuItem key={c.id} value={c.id}>{c.full_name}</MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setBookOpen(false)} sx={{ borderRadius: 2 }}>Cancel</Button>
                    <Button variant="contained" onClick={handleBookSlot} disabled={!bookCandidate}
                        sx={{ borderRadius: 2 }}>Confirm</Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}

/* ── Sub-components ── */
function InfoItem({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
    return (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{ color: 'text.secondary' }}>{icon}</Box>
            <Box>
                <Typography variant="caption" color="text.secondary">{label}</Typography>
                <Typography variant="body2" fontWeight={500}>{value}</Typography>
            </Box>
        </Box>
    );
}

function SlotButton({ slot, selected, onClick, isLight }: {
    slot: string; selected: boolean; onClick: () => void; isLight: boolean;
}) {
    return (
        <Paper
            variant="outlined"
            onClick={onClick}
            sx={{
                py: 1, textAlign: 'center', borderRadius: 2, cursor: 'pointer',
                transition: 'all 0.2s',
                bgcolor: selected ? 'primary.main' : 'transparent',
                color: selected ? '#fff' : 'text.primary',
                borderColor: selected ? 'primary.main' : 'divider',
                fontWeight: selected ? 600 : 400,
                fontSize: '0.8rem',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5,
                '&:hover': !selected ? {
                    borderColor: 'primary.main',
                    bgcolor: isLight ? 'rgba(37,99,235,0.04)' : 'rgba(59,130,246,0.08)',
                } : {},
            }}
        >
            {selected && <CheckCircle sx={{ fontSize: 14 }} />}
            <Typography variant="body2" fontWeight={selected ? 600 : 400} sx={{ color: 'inherit' }}>
                {slot}
            </Typography>
        </Paper>
    );
}
