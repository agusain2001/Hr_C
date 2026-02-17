import { useState, useEffect, useCallback, useRef } from 'react';
import {
    Box, Card, Typography, Button, LinearProgress, Grid, Chip, Dialog,
    DialogTitle, DialogContent, DialogActions,
} from '@mui/material';
import { Keyboard, Timer, Speed, CheckCircle, RestartAlt } from '@mui/icons-material';

const PARAGRAPHS = [
    "The quick brown fox jumps over the lazy dog near the serene riverbank while the golden sun sets behind the distant mountain range creating a picturesque scene that captivates every onlooker who happens to pass by on this beautiful evening.",
    "Technology continues to reshape the modern workplace with artificial intelligence and automation transforming how organizations recruit screen and evaluate potential candidates making the hiring process more efficient and data driven than ever before.",
    "Effective communication skills are essential for professional success in today's competitive job market where employers seek individuals who can articulate their ideas clearly collaborate with diverse teams and resolve conflicts diplomatically.",
    "The software development industry demands continuous learning and adaptation as new programming languages frameworks and best practices emerge regularly requiring developers to stay current with technological advancements and industry trends.",
    "Human resources professionals play a critical role in organizational success by managing talent acquisition employee engagement performance evaluation and workplace culture to create productive and inclusive environments for all team members.",
];

interface TypingResult {
    wpm: number;
    accuracy: number;
    correctChars: number;
    totalChars: number;
    timeSeconds: number;
    errors: number;
}

export default function TypingTest({ onComplete }: { onComplete?: (result: TypingResult) => void }) {
    const [paragraph, setParagraph] = useState('');
    const [typed, setTyped] = useState('');
    const [startTime, setStartTime] = useState<number | null>(null);
    const [timeLeft, setTimeLeft] = useState(60);
    const [isActive, setIsActive] = useState(false);
    const [isFinished, setIsFinished] = useState(false);
    const [result, setResult] = useState<TypingResult | null>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);

    // Pick random paragraph
    const initTest = useCallback(() => {
        setParagraph(PARAGRAPHS[Math.floor(Math.random() * PARAGRAPHS.length)]);
        setTyped('');
        setStartTime(null);
        setTimeLeft(60);
        setIsActive(false);
        setIsFinished(false);
        setResult(null);
    }, []);

    useEffect(() => { initTest(); }, [initTest]);

    // Timer countdown
    useEffect(() => {
        if (!isActive || isFinished) return;
        if (timeLeft <= 0) {
            finishTest();
            return;
        }
        const timer = setInterval(() => setTimeLeft(t => t - 1), 1000);
        return () => clearInterval(timer);
    }, [isActive, timeLeft, isFinished]);

    const finishTest = () => {
        setIsActive(false);
        setIsFinished(true);
        const elapsed = startTime ? (Date.now() - startTime) / 1000 : 60;
        const minutes = elapsed / 60;

        let correct = 0, errors = 0;
        for (let i = 0; i < typed.length; i++) {
            if (i < paragraph.length && typed[i] === paragraph[i]) correct++;
            else errors++;
        }

        const words = correct / 5; // standard: 5 chars = 1 word
        const wpm = Math.round(words / minutes);
        const accuracy = typed.length > 0 ? Math.round((correct / typed.length) * 100) : 0;

        const res: TypingResult = { wpm, accuracy, correctChars: correct, totalChars: typed.length, timeSeconds: Math.round(elapsed), errors };
        setResult(res);
        onComplete?.(res);
    };

    const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        // Block paste
        const value = e.target.value;
        if (!isActive && !isFinished && value.length === 1) {
            setStartTime(Date.now());
            setIsActive(true);
        }
        if (isFinished) return;
        setTyped(value);
        // Auto-finish if typed entire paragraph
        if (value.length >= paragraph.length) {
            finishTest();
        }
    };

    const handlePaste = (e: React.ClipboardEvent) => { e.preventDefault(); };

    const getCharColor = (index: number) => {
        if (index >= typed.length) return 'text.secondary';
        if (typed[index] === paragraph[index]) return '#10B981';
        return '#EF4444';
    };

    return (
        <Box>
            <Card sx={{ p: 3, mb: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                    <Keyboard sx={{ color: 'primary.main' }} />
                    <Typography variant="h6" fontWeight={700}>Typing Speed Test</Typography>
                    <Box sx={{ flex: 1 }} />
                    <Chip icon={<Timer />} label={`${timeLeft}s`}
                        color={timeLeft <= 10 ? 'error' : 'primary'} variant="outlined" />
                    {isFinished && (
                        <Button size="small" startIcon={<RestartAlt />} onClick={initTest}>Restart</Button>
                    )}
                </Box>

                <LinearProgress variant="determinate" value={((60 - timeLeft) / 60) * 100}
                    sx={{
                        mb: 3, height: 4, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.06)',
                        '& .MuiLinearProgress-bar': { bgcolor: timeLeft <= 10 ? 'error.main' : 'primary.main' }
                    }} />

                {/* Target paragraph */}
                <Box sx={{
                    p: 2.5, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.03)',
                    border: '1px solid rgba(255,255,255,0.06)', mb: 2,
                    fontFamily: '"JetBrains Mono", "Fira Code", monospace', fontSize: '1.05rem',
                    lineHeight: 1.8, letterSpacing: '0.01em', userSelect: 'none',
                }}>
                    {paragraph.split('').map((char, i) => (
                        <span key={i} style={{
                            color: i >= typed.length ? '#94A3B8' :
                                typed[i] === paragraph[i] ? '#10B981' : '#EF4444',
                            textDecoration: i < typed.length && typed[i] !== paragraph[i] ? 'underline' : 'none',
                            backgroundColor: i === typed.length ? 'rgba(108,99,255,0.3)' : 'transparent',
                            borderRadius: 2,
                        }}>{char}</span>
                    ))}
                </Box>

                {/* Typing area */}
                <textarea
                    ref={inputRef}
                    value={typed}
                    onChange={handleInput}
                    onPaste={handlePaste}
                    disabled={isFinished}
                    placeholder={isActive ? '' : 'Start typing to begin the test...'}
                    style={{
                        width: '100%', minHeight: 100, padding: 16, borderRadius: 12,
                        border: '1px solid rgba(255,255,255,0.1)', backgroundColor: 'rgba(255,255,255,0.03)',
                        color: '#F1F5F9', fontFamily: '"JetBrains Mono", "Fira Code", monospace',
                        fontSize: '1rem', lineHeight: 1.6, resize: 'none', outline: 'none',
                    }}
                    autoFocus
                />
            </Card>

            {/* Results */}
            {result && (
                <Card sx={{ p: 3 }}>
                    <Typography variant="h6" gutterBottom>
                        <CheckCircle sx={{ color: 'success.main', mr: 1, verticalAlign: 'text-bottom' }} />Test Results
                    </Typography>
                    <Grid container spacing={2} sx={{ mt: 1 }}>
                        <Grid size={{ xs: 6, sm: 3 }}>
                            <Card variant="outlined" sx={{ p: 2, textAlign: 'center', bgcolor: 'rgba(108,99,255,0.06)' }}>
                                <Speed sx={{ color: 'primary.main', mb: 0.5 }} />
                                <Typography variant="h4" fontWeight={700} color="primary.main">{result.wpm}</Typography>
                                <Typography variant="caption" color="text.secondary">WPM</Typography>
                            </Card>
                        </Grid>
                        <Grid size={{ xs: 6, sm: 3 }}>
                            <Card variant="outlined" sx={{ p: 2, textAlign: 'center', bgcolor: 'rgba(16,185,129,0.06)' }}>
                                <CheckCircle sx={{ color: 'success.main', mb: 0.5 }} />
                                <Typography variant="h4" fontWeight={700} color="success.main">{result.accuracy}%</Typography>
                                <Typography variant="caption" color="text.secondary">Accuracy</Typography>
                            </Card>
                        </Grid>
                        <Grid size={{ xs: 6, sm: 3 }}>
                            <Card variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
                                <Typography variant="h4" fontWeight={700}>{result.correctChars}</Typography>
                                <Typography variant="caption" color="text.secondary">Correct Chars</Typography>
                            </Card>
                        </Grid>
                        <Grid size={{ xs: 6, sm: 3 }}>
                            <Card variant="outlined" sx={{ p: 2, textAlign: 'center', bgcolor: result.errors > 0 ? 'rgba(239,68,68,0.06)' : undefined }}>
                                <Typography variant="h4" fontWeight={700} color={result.errors > 0 ? 'error.main' : 'text.primary'}>{result.errors}</Typography>
                                <Typography variant="caption" color="text.secondary">Errors</Typography>
                            </Card>
                        </Grid>
                    </Grid>
                </Card>
            )}
        </Box>
    );
}
