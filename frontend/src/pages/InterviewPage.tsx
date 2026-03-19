import { useState, useRef, useEffect, useCallback } from 'react';
import {
    Box, Typography, TextField, Button, IconButton, LinearProgress,
    Paper, Fade, CircularProgress, MenuItem, Select, FormControl,
    InputLabel, Chip, Tooltip, useTheme, useMediaQuery, Drawer, Avatar,
} from '@mui/material';
import {
    Send, ArrowBack, CloudUpload, SmartToy, Person,
    CheckCircleOutline, PlayArrow, ContentCopy, AttachFile,
    HelpOutline, Menu as MenuIcon, Close,
    CheckCircle, FiberManualRecord, Description, Info,
    Coffee,
} from '@mui/icons-material';
import { interviewAPI, extractErrorMessage } from '../services/api';
import axios from 'axios';

interface Message {
    id: string;
    role: 'ai' | 'user';
    content: string;
    timestamp: Date;
}

const progressSteps = [
    'Personal Information',
    'Education History',
    'Work Experience',
    'Skills Assessment',
];

export default function InterviewPage() {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));
    const isLight = theme.palette.mode === 'light';
    const [phase, setPhase] = useState<'start' | 'chat' | 'complete'>('start');
    const [interviewId, setInterviewId] = useState('');
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [progress, setProgress] = useState(0);
    const [questionsTotal, setQuestionsTotal] = useState(0);
    const [questionsAnswered, setQuestionsAnswered] = useState(0);
    const [sending, setSending] = useState(false);
    const [copied, setCopied] = useState('');
    const chatEndRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [leftDrawer, setLeftDrawer] = useState(false);
    const [rightDrawer, setRightDrawer] = useState(false);

    // Start form
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [role, setRole] = useState('Software Engineer');

    const scrollToBottom = useCallback(() => {
        setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    }, []);

    useEffect(() => { scrollToBottom(); }, [messages]);

    const addMessage = (role: 'ai' | 'user', content: string) => {
        setMessages(prev => [...prev, { id: Date.now().toString(), role, content, timestamp: new Date() }]);
    };

    const handleStart = async () => {
        if (!name || !email) return;
        setLoading(true);
        try {
            const { data } = await interviewAPI.start(role, email);
            setInterviewId(data.session_id);
            setQuestionsTotal(data.total_questions || 10);
            setPhase('chat');
            addMessage('ai', data.first_question || `Welcome ${name}! Let\'s begin your interview for the ${role} position. Please start by telling me about yourself.`);
        } catch (err) {
            addMessage('ai', extractErrorMessage(err));
        }
        setLoading(false);
    };

    const handleSend = async () => {
        const text = input.trim();
        if (!text || sending) return;
        addMessage('user', text);
        setInput('');
        setSending(true);
        try {
            const { data } = await interviewAPI.respond(interviewId, text);
            if (data.is_complete) {
                setPhase('complete');
                addMessage('ai', data.message || 'Thank you for completing the interview! We will review your responses and get back to you soon.');
            } else {
                addMessage('ai', data.next_question || data.message || '');
                setQuestionsAnswered(data.current_question_number ? data.current_question_number - 1 : questionsAnswered + 1);
                setProgress(data.progress_percentage || ((questionsAnswered + 1) / questionsTotal) * 100);
            }
        } catch (err) {
            addMessage('ai', `I encountered an issue: ${extractErrorMessage(err)}. Please try again.`);
        }
        setSending(false);
    };

    const handleBack = async () => {
        if (!interviewId) return;
        setSending(true);
        try {
            const { data } = await interviewAPI.goBack(interviewId);
            if (data.question || data.previous_question) {
                setMessages(prev => prev.slice(0, -2));
                addMessage('ai', data.question || data.previous_question);
                setQuestionsAnswered(Math.max(0, questionsAnswered - 1));
                setProgress(Math.max(0, progress - (100 / questionsTotal)));
            }
        } catch { }
        setSending(false);
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !interviewId) return;
        addMessage('user', `📎 Uploaded: ${file.name}`);
        setSending(true);
        try {
            const formData = new FormData();
            formData.append('file', file);
            formData.append('session_id', interviewId);
            formData.append('document_type', 'resume');
            const { data } = await axios.post(
                `${import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1'}/interview/upload-document`,
                formData, { headers: { 'Content-Type': 'multipart/form-data' } }
            );
            addMessage('ai', data.message || 'Resume received! Let me review it.');
        } catch {
            addMessage('ai', 'I could not process the file. Please try again.');
        }
        setSending(false);
    };

    const handleCopy = (text: string) => {
        navigator.clipboard.writeText(text);
        setCopied(text);
        setTimeout(() => setCopied(''), 2000);
    };

    const handleSubmit = async () => {
        if (!interviewId) return;
        setLoading(true);
        try {
            await interviewAPI.submit(interviewId);
            addMessage('ai', '✅ Your interview has been submitted successfully. Thank you!');
        } catch (err) {
            addMessage('ai', extractErrorMessage(err));
        }
        setLoading(false);
    };

    const currentStep = Math.min(Math.floor(questionsAnswered / Math.max(1, Math.ceil(questionsTotal / 4))), 3);

    /* ── START SCREEN ── */
    if (phase === 'start') {
        return (
            <Box sx={{
                minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
                bgcolor: 'background.default', p: 2,
            }}>
                <Paper elevation={0} sx={{
                    width: '100%', maxWidth: 480, p: { xs: 3, sm: 5 }, borderRadius: 4,
                    border: 1, borderColor: 'divider', bgcolor: 'background.paper',
                }}>
                    <Box sx={{ textAlign: 'center', mb: 4 }}>
                        <Box sx={{
                            width: 56, height: 56, borderRadius: '16px', mx: 'auto', mb: 2,
                            background: 'linear-gradient(135deg, #2563EB, #1D4ED8)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                            <SmartToy sx={{ color: '#fff', fontSize: 28 }} />
                        </Box>
                        <Typography variant="h5" fontWeight={700} gutterBottom>TalentScout AI</Typography>
                        <Typography color="text.secondary">Automated Screening Interview</Typography>
                    </Box>

                    <TextField fullWidth label="Full Name" value={name} onChange={e => setName(e.target.value)}
                        sx={{ mb: 2 }} size="small" />
                    <TextField fullWidth label="Email Address" type="email" value={email}
                        onChange={e => setEmail(e.target.value)} sx={{ mb: 2 }} size="small" />
                    <FormControl fullWidth size="small" sx={{ mb: 3 }}>
                        <InputLabel>Role Applied For</InputLabel>
                        <Select value={role} label="Role Applied For" onChange={e => setRole(e.target.value)}>
                            {['Software Engineer', 'Product Manager', 'Data Analyst', 'UX Designer', 'DevOps Engineer', 'Marketing Manager'].map(r => (
                                <MenuItem key={r} value={r}>{r}</MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                    <Button fullWidth variant="contained" size="large" onClick={handleStart}
                        disabled={!name || !email || loading}
                        startIcon={loading ? <CircularProgress size={18} color="inherit" /> : <PlayArrow />}
                        sx={{ borderRadius: 2, py: 1.2, fontSize: '1rem' }}>
                        {loading ? 'Starting...' : 'Begin Interview'}
                    </Button>
                </Paper>
            </Box>
        );
    }

    /* ── LEFT SIDEBAR CONTENT ── */
    const leftSidebar = (
        <Box sx={{ p: 2.5, height: '100%', display: 'flex', flexDirection: 'column' }}>
            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 2 }}>Interview Progress</Typography>
            {progressSteps.map((step, i) => {
                const done = i < currentStep;
                const active = i === currentStep;
                return (
                    <Box key={i} sx={{ display: 'flex', gap: 1.5, mb: i < 3 ? 2 : 0, alignItems: 'flex-start' }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                            <Box sx={{
                                width: 28, height: 28, borderRadius: '50%',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                bgcolor: done ? '#22C55E' : active ? 'primary.main' : isLight ? '#E2E8F0' : 'rgba(255,255,255,0.1)',
                                color: done || active ? '#fff' : 'text.secondary',
                                fontSize: '0.75rem', fontWeight: 700,
                                transition: 'all 0.3s',
                            }}>
                                {done ? <CheckCircle sx={{ fontSize: 16 }} /> : i + 1}
                            </Box>
                            {i < 3 && <Box sx={{ width: 2, height: 24, bgcolor: done ? '#22C55E' : 'divider', mt: 0.5 }} />}
                        </Box>
                        <Box sx={{ pt: 0.3 }}>
                            <Typography fontSize="0.8rem" fontWeight={active ? 600 : 400}
                                color={active ? 'text.primary' : 'text.secondary'}>
                                {step}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                {done ? 'Completed' : active ? 'In progress' : 'Pending'}
                            </Typography>
                        </Box>
                    </Box>
                );
            })}
            <Box sx={{ mt: 'auto', pt: 2 }}>
                <Typography variant="caption" color="text.secondary" gutterBottom display="block">
                    Overall Progress
                </Typography>
                <LinearProgress variant="determinate" value={progress} sx={{
                    height: 6, borderRadius: 3,
                    bgcolor: isLight ? '#E2E8F0' : 'rgba(255,255,255,0.1)',
                    '& .MuiLinearProgress-bar': { borderRadius: 3, bgcolor: '#22C55E' },
                }} />
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                    {questionsAnswered}/{questionsTotal} questions
                </Typography>
            </Box>
        </Box>
    );

    /* ── RIGHT SIDEBAR CONTENT ── */
    const rightSidebar = (
        <Box sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
            {/* Resume Card */}
            <Paper variant="outlined" sx={{ borderRadius: 2, p: 2, textAlign: 'center' }}>
                <Description sx={{ fontSize: 36, color: 'primary.main', mb: 1 }} />
                <Typography variant="body2" fontWeight={600}>Resume.pdf</Typography>
                <Typography variant="caption" color="text.secondary" display="block" mb={1}>
                    Upload your resume for better results
                </Typography>
                <Button size="small" variant="outlined" onClick={() => fileInputRef.current?.click()}
                    sx={{ borderRadius: 2, textTransform: 'none', fontSize: '0.75rem' }}>
                    Upload Document
                </Button>
                <input ref={fileInputRef} type="file" hidden accept=".pdf,.doc,.docx" onChange={handleFileUpload} />
            </Paper>

            {/* Job Details */}
            <Paper variant="outlined" sx={{ borderRadius: 2, p: 2 }}>
                <Typography variant="subtitle2" fontWeight={600} gutterBottom>Job Details</Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <DetailRow label="Position" value={role} />
                    <DetailRow label="Department" value="Engineering" />
                    <DetailRow label="Location" value="Remote" />
                </Box>
            </Paper>

            {/* Need a break */}
            <Paper variant="outlined" sx={{
                borderRadius: 2, p: 2, textAlign: 'center',
                bgcolor: isLight ? '#FFF7ED' : 'rgba(245,158,11,0.08)',
                borderColor: isLight ? '#FED7AA' : 'rgba(245,158,11,0.2)',
            }}>
                <Coffee sx={{ fontSize: 28, color: '#F59E0B', mb: 0.5 }} />
                <Typography variant="body2" fontWeight={600}>Need a break?</Typography>
                <Typography variant="caption" color="text.secondary">
                    Your progress is saved automatically. You can return anytime.
                </Typography>
            </Paper>
        </Box>
    );

    /* ── CHAT LAYOUT ── */
    return (
        <Box sx={{ height: '100vh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
            {/* Header */}
            <Paper elevation={0} sx={{
                px: { xs: 2, sm: 3 }, py: 1.5, borderBottom: 1, borderColor: 'divider',
                display: 'flex', alignItems: 'center', gap: 1.5, bgcolor: 'background.paper',
            }}>
                {isMobile && (
                    <IconButton size="small" onClick={() => setLeftDrawer(true)}>
                        <MenuIcon />
                    </IconButton>
                )}
                <Box sx={{
                    width: 32, height: 32, borderRadius: '8px',
                    background: 'linear-gradient(135deg, #2563EB, #1D4ED8)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                    <SmartToy sx={{ color: '#fff', fontSize: 18 }} />
                </Box>
                <Box sx={{ flex: 1 }}>
                    <Typography fontSize="0.9rem" fontWeight={700}>TalentScout AI</Typography>
                    <Typography variant="caption" color="text.secondary">Automated Screening</Typography>
                </Box>
                <Tooltip title="Help">
                    <IconButton size="small" sx={{ color: 'text.secondary' }}>
                        <HelpOutline fontSize="small" />
                    </IconButton>
                </Tooltip>
                <Avatar sx={{ width: 32, height: 32, bgcolor: '#22C55E', fontSize: '0.8rem' }}>
                    {name[0] || 'U'}
                </Avatar>
                {isMobile && (
                    <IconButton size="small" onClick={() => setRightDrawer(true)}>
                        <Info fontSize="small" />
                    </IconButton>
                )}
            </Paper>

            <Box sx={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
                {/* Left Sidebar */}
                {isMobile ? (
                    <Drawer open={leftDrawer} onClose={() => setLeftDrawer(false)}
                        PaperProps={{ sx: { width: 260, bgcolor: 'background.paper' } }}>
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', p: 1 }}>
                            <IconButton size="small" onClick={() => setLeftDrawer(false)}><Close fontSize="small" /></IconButton>
                        </Box>
                        {leftSidebar}
                    </Drawer>
                ) : (
                    <Box sx={{
                        width: 260, borderRight: 1, borderColor: 'divider',
                        bgcolor: 'background.paper', overflow: 'auto', flexShrink: 0,
                    }}>
                        {leftSidebar}
                    </Box>
                )}

                {/* Chat Area */}
                <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                    <Box sx={{ flex: 1, overflow: 'auto', p: { xs: 2, sm: 3 } }}>
                        {messages.map((msg) => (
                            <Fade key={msg.id} in timeout={300}>
                                <Box sx={{
                                    display: 'flex', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
                                    mb: 2,
                                }}>
                                    {msg.role === 'ai' && (
                                        <Box sx={{
                                            width: 32, height: 32, borderRadius: '50%',
                                            bgcolor: 'primary.main', display: 'flex',
                                            alignItems: 'center', justifyContent: 'center', mr: 1.5, flexShrink: 0, mt: 0.5,
                                        }}>
                                            <SmartToy sx={{ color: '#fff', fontSize: 16 }} />
                                        </Box>
                                    )}
                                    <Box sx={{ maxWidth: '70%' }}>
                                        <Paper elevation={0} sx={{
                                            px: 2.5, py: 1.5, borderRadius: 3,
                                            ...(msg.role === 'user' ? {
                                                bgcolor: 'primary.main', color: '#fff',
                                                borderBottomRightRadius: 4,
                                            } : {
                                                bgcolor: isLight ? '#F1F5F9' : 'rgba(255,255,255,0.06)',
                                                borderBottomLeftRadius: 4,
                                            }),
                                        }}>
                                            <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>
                                                {msg.content}
                                            </Typography>
                                        </Paper>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5, px: 0.5 }}>
                                            <Typography variant="caption" color="text.secondary">
                                                {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                            </Typography>
                                            {msg.role === 'ai' && (
                                                <Tooltip title={copied === msg.content ? 'Copied!' : 'Copy'}>
                                                    <IconButton size="small" onClick={() => handleCopy(msg.content)}
                                                        sx={{ color: 'text.secondary' }}>
                                                        <ContentCopy sx={{ fontSize: 12 }} />
                                                    </IconButton>
                                                </Tooltip>
                                            )}
                                        </Box>
                                    </Box>
                                    {msg.role === 'user' && (
                                        <Avatar sx={{
                                            width: 32, height: 32, ml: 1.5, mt: 0.5,
                                            bgcolor: '#22C55E', fontSize: '0.75rem',
                                        }}>
                                            {name[0] || 'U'}
                                        </Avatar>
                                    )}
                                </Box>
                            </Fade>
                        ))}

                        {/* Typing indicator */}
                        {sending && (
                            <Box sx={{ display: 'flex', gap: 1.5, mb: 2 }}>
                                <Box sx={{
                                    width: 32, height: 32, borderRadius: '50%',
                                    bgcolor: 'primary.main', display: 'flex',
                                    alignItems: 'center', justifyContent: 'center',
                                }}>
                                    <SmartToy sx={{ color: '#fff', fontSize: 16 }} />
                                </Box>
                                <Paper elevation={0} sx={{
                                    px: 2.5, py: 1.5, borderRadius: 3,
                                    bgcolor: isLight ? '#F1F5F9' : 'rgba(255,255,255,0.06)',
                                    display: 'flex', gap: 0.5, alignItems: 'center',
                                }}>
                                    {[0, 1, 2].map(i => (
                                        <Box key={i} sx={{
                                            width: 8, height: 8, borderRadius: '50%',
                                            bgcolor: 'text.secondary',
                                            animation: 'pulse 1.4s infinite', animationDelay: `${i * 0.2}s`,
                                        }} />
                                    ))}
                                </Paper>
                            </Box>
                        )}
                        <div ref={chatEndRef} />
                    </Box>

                    {/* Tip bar */}
                    {phase === 'chat' && (
                        <Box sx={{
                            mx: { xs: 2, sm: 3 }, mb: 1, px: 2, py: 1,
                            borderRadius: 2,
                            bgcolor: isLight ? '#F0FDF4' : 'rgba(34,197,94,0.08)',
                            display: 'flex', alignItems: 'center', gap: 1,
                        }}>
                            <Info sx={{ fontSize: 16, color: '#22C55E' }} />
                            <Typography variant="caption" color="text.secondary">
                                💡 Tip: Provide detailed answers with specific examples for a better assessment.
                            </Typography>
                        </Box>
                    )}

                    {/* Input area */}
                    {phase === 'chat' && (
                        <Box sx={{
                            px: { xs: 2, sm: 3 }, py: 2, borderTop: 1, borderColor: 'divider',
                            bgcolor: 'background.paper',
                        }}>
                            <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-end' }}>
                                <Tooltip title="Attach file">
                                    <IconButton size="small" onClick={() => fileInputRef.current?.click()}
                                        sx={{ color: 'text.secondary', mb: 0.5 }}>
                                        <AttachFile fontSize="small" />
                                    </IconButton>
                                </Tooltip>
                                <TextField
                                    fullWidth multiline maxRows={4}
                                    value={input}
                                    onChange={e => setInput(e.target.value)}
                                    onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                                    placeholder="Type your answer here..."
                                    disabled={sending}
                                    sx={{
                                        '& .MuiOutlinedInput-root': { borderRadius: 3, bgcolor: 'background.default' },
                                    }}
                                    size="small"
                                />
                                {messages.length > 1 && (
                                    <Tooltip title="Go back">
                                        <span>
                                            <IconButton size="small" onClick={handleBack} disabled={sending}
                                                sx={{ color: 'text.secondary', mb: 0.5 }}>
                                                <ArrowBack fontSize="small" />
                                            </IconButton>
                                        </span>
                                    </Tooltip>
                                )}
                                <IconButton onClick={handleSend} disabled={!input.trim() || sending}
                                    sx={{
                                        bgcolor: 'primary.main', color: '#fff', mb: 0.5,
                                        '&:hover': { bgcolor: 'primary.dark' },
                                        '&.Mui-disabled': { bgcolor: isLight ? '#E2E8F0' : 'rgba(255,255,255,0.08)' },
                                    }}>
                                    <Send fontSize="small" />
                                </IconButton>
                            </Box>
                            <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block', textAlign: 'center' }}>
                                Press Enter to send, Shift + Enter for new line
                            </Typography>
                        </Box>
                    )}

                    {/* Complete actions */}
                    {phase === 'complete' && (
                        <Box sx={{
                            px: 3, py: 2, borderTop: 1, borderColor: 'divider',
                            bgcolor: 'background.paper', textAlign: 'center',
                        }}>
                            <CheckCircleOutline sx={{ fontSize: 48, color: '#22C55E', mb: 1 }} />
                            <Typography variant="h6" fontWeight={600} gutterBottom>Interview Complete!</Typography>
                            <Button variant="contained" onClick={handleSubmit} disabled={loading}
                                sx={{ borderRadius: 2 }}>
                                {loading ? 'Submitting...' : 'Submit Interview'}
                            </Button>
                        </Box>
                    )}
                </Box>

                {/* Right Sidebar */}
                {isMobile ? (
                    <Drawer anchor="right" open={rightDrawer} onClose={() => setRightDrawer(false)}
                        PaperProps={{ sx: { width: 260, bgcolor: 'background.paper' } }}>
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', p: 1 }}>
                            <IconButton size="small" onClick={() => setRightDrawer(false)}><Close fontSize="small" /></IconButton>
                        </Box>
                        {rightSidebar}
                    </Drawer>
                ) : (
                    <Box sx={{
                        width: 260, borderLeft: 1, borderColor: 'divider',
                        bgcolor: 'background.paper', overflow: 'auto', flexShrink: 0,
                    }}>
                        {rightSidebar}
                    </Box>
                )}
            </Box>
        </Box>
    );
}

function DetailRow({ label, value }: { label: string; value: string }) {
    return (
        <Box>
            <Typography variant="caption" color="text.secondary">{label}</Typography>
            <Typography variant="body2" fontWeight={500}>{value}</Typography>
        </Box>
    );
}
