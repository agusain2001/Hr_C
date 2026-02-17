import { Box, Typography } from '@mui/material';
import TypingTest from '../components/TypingTest';

export default function TypingTestPage() {
    const handleComplete = (result: { wpm: number; accuracy: number }) => {
        console.log('Typing test result:', result);
        // In a full integration, this would POST to /api/v1/interview/typing-result
    };

    return (
        <Box>
            <Typography variant="h5" fontWeight={700} gutterBottom>Typing Speed Assessment</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                This test measures typing speed (WPM) and accuracy. You have 60 seconds. Copy-paste is disabled.
            </Typography>
            <TypingTest onComplete={handleComplete} />
        </Box>
    );
}
