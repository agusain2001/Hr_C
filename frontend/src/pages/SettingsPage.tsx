import { useEffect, useState } from 'react';
import {
    Box, Card, Grid, Typography, TextField, Button, Slider, Table, TableBody,
    TableCell, TableHead, TableRow, TableContainer, Dialog, DialogTitle,
    DialogContent, DialogActions, Chip, Fade, CircularProgress,
    FormControl, InputLabel, Select, MenuItem,
} from '@mui/material';
import { Save, PersonAdd } from '@mui/icons-material';
import { configAPI, authAPI, extractErrorMessage } from '../services/api';
import { useToastStore } from '../store/toastStore';
import EmptyState from '../components/EmptyState';

interface WeightConfig { experience: number; skills: number; stability: number; communication: number; role_fit: number }
interface QuestionItem { id?: string; question_text: string; phase: number; role: string }

export default function SettingsPage() {
    const toast = useToastStore();
    const [weights, setWeights] = useState<WeightConfig>({ experience: 25, skills: 20, stability: 15, communication: 20, role_fit: 20 });
    const [questions, setQuestions] = useState<QuestionItem[]>([]);
    const [qRoleFilter, setQRoleFilter] = useState('');
    const [userDialog, setUserDialog] = useState(false);
    const [newUser, setNewUser] = useState({ email: '', full_name: '', password: '', role: 'hr_executive' });
    const [savingWeights, setSavingWeights] = useState(false);
    const [creatingUser, setCreatingUser] = useState(false);
    const totalWeight = Object.values(weights).reduce((s, v) => s + v, 0);

    useEffect(() => {
        configAPI.getWeights().then(({ data }) => setWeights(data)).catch(() => { });
    }, []);

    useEffect(() => {
        configAPI.getQuestions(qRoleFilter || undefined).then(({ data }) => setQuestions(data.questions || [])).catch(() => { });
    }, [qRoleFilter]);

    const saveWeights = async () => {
        setSavingWeights(true);
        try {
            await configAPI.updateWeights(weights as Record<string, number>);
            toast.success('Scoring weights saved successfully');
        } catch (err) {
            toast.error(extractErrorMessage(err));
        }
        setSavingWeights(false);
    };

    const createUser = async () => {
        if (!newUser.email || !newUser.full_name || !newUser.password) {
            toast.warning('Please fill in all fields');
            return;
        }
        setCreatingUser(true);
        try {
            await authAPI.register(newUser);
            setUserDialog(false);
            setNewUser({ email: '', full_name: '', password: '', role: 'hr_executive' });
            toast.success(`User ${newUser.full_name} created successfully`);
        } catch (err) {
            toast.error(extractErrorMessage(err));
        }
        setCreatingUser(false);
    };

    const weightSliders = [
        { key: 'experience' as const, label: 'Experience', max: 40, color: '#6C63FF' },
        { key: 'skills' as const, label: 'Skills', max: 40, color: '#3B82F6' },
        { key: 'stability' as const, label: 'Stability', max: 30, color: '#06D6A0' },
        { key: 'communication' as const, label: 'Communication', max: 40, color: '#F59E0B' },
        { key: 'role_fit' as const, label: 'Role Fit', max: 40, color: '#EC4899' },
    ];

    return (
        <Box>
            <Grid container spacing={2.5}>
                {/* Scoring Weights */}
                <Grid size={{ xs: 12, md: 6 }}>
                    <Fade in timeout={500}>
                        <Card sx={{ p: 3 }}>
                            <Typography variant="h6" gutterBottom>Scoring Weights</Typography>
                            <Typography variant="body2" color="text.secondary" gutterBottom>
                                Total must equal 100. Current: <Chip label={totalWeight} size="small"
                                    color={totalWeight === 100 ? 'success' : 'error'} sx={{ ml: 0.5 }} />
                            </Typography>
                            <Box sx={{ mt: 2 }}>
                                {weightSliders.map(w => (
                                    <Box key={w.key} sx={{ mb: 2.5 }}>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                                            <Typography variant="body2">{w.label}</Typography>
                                            <Typography variant="body2" fontWeight={600}>{weights[w.key]}</Typography>
                                        </Box>
                                        <Slider value={weights[w.key]} onChange={(_, v) => setWeights({ ...weights, [w.key]: v as number })}
                                            min={0} max={w.max} sx={{ color: w.color, '& .MuiSlider-rail': { bgcolor: 'rgba(255,255,255,0.1)' } }} />
                                    </Box>
                                ))}
                            </Box>
                            <Button variant="contained" startIcon={savingWeights ? <CircularProgress size={16} color="inherit" /> : <Save />}
                                onClick={saveWeights} disabled={totalWeight !== 100 || savingWeights} fullWidth sx={{ mt: 1 }}>
                                {savingWeights ? 'Saving…' : 'Save Weights'}
                            </Button>
                        </Card>
                    </Fade>
                </Grid>

                {/* User Management */}
                <Grid size={{ xs: 12, md: 6 }}>
                    <Fade in timeout={600}>
                        <Card sx={{ p: 3, mb: 2.5 }}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                <Typography variant="h6">User Management</Typography>
                                <Button variant="contained" size="small" startIcon={<PersonAdd />} onClick={() => setUserDialog(true)}>Add User</Button>
                            </Box>
                            <Typography variant="body2" color="text.secondary">
                                API users who can log in to this dashboard. Roles determine what actions they can perform.
                            </Typography>
                            <Box sx={{ mt: 2, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                                {[{ role: 'admin', desc: 'Full access' }, { role: 'hr_manager', desc: 'Manage candidates & scoring' },
                                { role: 'hr_executive', desc: 'View & update candidates' }, { role: 'viewer', desc: 'Read-only access' }].map(r => (
                                    <Chip key={r.role} label={`${r.role}: ${r.desc}`} size="small" variant="outlined" sx={{ borderRadius: 2 }} />
                                ))}
                            </Box>
                        </Card>
                    </Fade>

                    {/* Roles */}
                    <Fade in timeout={700}>
                        <Card sx={{ p: 3 }}>
                            <Typography variant="h6" gutterBottom>Available Roles</Typography>
                            <Typography variant="body2" color="text.secondary" gutterBottom>
                                Interview roles that candidates can be screened for
                            </Typography>
                            <Box sx={{ mt: 1, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                                {['Software Developer', 'Marketing', 'Sales', 'Data Analyst', 'HR'].map(r => (
                                    <Chip key={r} label={r} color="primary" variant="outlined" />
                                ))}
                            </Box>
                        </Card>
                    </Fade>
                </Grid>

                {/* Questions */}
                <Grid size={12}>
                    <Fade in timeout={800}>
                        <Card sx={{ p: 3 }}>
                            <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', mb: 2 }}>
                                <Typography variant="h6" sx={{ flex: 1 }}>Interview Questions</Typography>
                                <FormControl size="small" sx={{ minWidth: 160 }}>
                                    <InputLabel>Role</InputLabel>
                                    <Select value={qRoleFilter} onChange={e => setQRoleFilter(e.target.value)} label="Role">
                                        <MenuItem value="">All</MenuItem>
                                        {['Software Developer', 'Marketing', 'Sales', 'Data Analyst', 'HR'].map(r => <MenuItem key={r} value={r}>{r}</MenuItem>)}
                                    </Select>
                                </FormControl>
                            </Box>
                            <TableContainer sx={{ maxHeight: 400 }}>
                                <Table size="small" stickyHeader>
                                    <TableHead>
                                        <TableRow>
                                            <TableCell sx={{ fontWeight: 700 }}>Question</TableCell>
                                            <TableCell align="center" sx={{ fontWeight: 700 }}>Phase</TableCell>
                                            <TableCell sx={{ fontWeight: 700 }}>Role</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {questions.length === 0 ? (
                                            <TableRow><TableCell colSpan={3} sx={{ border: 0, py: 4 }}>
                                                <EmptyState variant="empty" title="No custom questions" subtitle="Default question banks are used for all roles." />
                                            </TableCell></TableRow>
                                        ) : questions.map((q, i) => (
                                            <TableRow key={i}>
                                                <TableCell><Typography fontSize="0.85rem">{q.question_text}</Typography></TableCell>
                                                <TableCell align="center"><Chip label={`Phase ${q.phase}`} size="small" /></TableCell>
                                                <TableCell><Chip label={q.role} size="small" variant="outlined" /></TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </Card>
                    </Fade>
                </Grid>
            </Grid>

            {/* Add User Dialog */}
            <Dialog open={userDialog} onClose={() => setUserDialog(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Create New User</DialogTitle>
                <DialogContent>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
                        <TextField label="Full Name" value={newUser.full_name} onChange={e => setNewUser({ ...newUser, full_name: e.target.value })} autoFocus />
                        <TextField label="Email" type="email" value={newUser.email} onChange={e => setNewUser({ ...newUser, email: e.target.value })} />
                        <TextField label="Password" type="password" value={newUser.password} onChange={e => setNewUser({ ...newUser, password: e.target.value })} />
                        <FormControl>
                            <InputLabel>Role</InputLabel>
                            <Select value={newUser.role} onChange={e => setNewUser({ ...newUser, role: e.target.value })} label="Role">
                                {['admin', 'hr_manager', 'hr_executive', 'viewer'].map(r => <MenuItem key={r} value={r}>{r}</MenuItem>)}
                            </Select>
                        </FormControl>
                    </Box>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setUserDialog(false)} disabled={creatingUser}>Cancel</Button>
                    <Button variant="contained" onClick={createUser} disabled={creatingUser}>
                        {creatingUser ? 'Creating…' : 'Create User'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
