import { Box, Typography } from '@mui/material';
import { SearchOff, Inbox, CalendarMonth, Assessment } from '@mui/icons-material';

type Variant = 'search' | 'empty' | 'calendar' | 'scoring';

const configs: Record<Variant, { icon: React.ReactNode; title: string; subtitle: string }> = {
    search: { icon: <SearchOff />, title: 'No results found', subtitle: 'Try adjusting your filters or search terms' },
    empty: { icon: <Inbox />, title: 'Nothing here yet', subtitle: 'Data will appear here as candidates are processed' },
    calendar: { icon: <CalendarMonth />, title: 'No events scheduled', subtitle: 'Create interview slots to get started' },
    scoring: { icon: <Assessment />, title: 'No scores available', subtitle: 'Scores are calculated after interview completion' },
};

export default function EmptyState({ variant = 'empty', title, subtitle }: {
    variant?: Variant; title?: string; subtitle?: string;
}) {
    const cfg = configs[variant];
    return (
        <Box sx={{
            display: 'flex', flexDirection: 'column', alignItems: 'center',
            justifyContent: 'center', py: 8, px: 2, opacity: 0.7,
        }}>
            <Box sx={{
                width: 80, height: 80, borderRadius: 3, mb: 2,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                bgcolor: 'rgba(108,99,255,0.08)', color: 'primary.light',
                '& svg': { fontSize: 40 },
            }}>
                {cfg.icon}
            </Box>
            <Typography variant="h6" fontWeight={600} gutterBottom>{title || cfg.title}</Typography>
            <Typography variant="body2" color="text.secondary" textAlign="center" maxWidth={300}>
                {subtitle || cfg.subtitle}
            </Typography>
        </Box>
    );
}
