import { useState, type ReactElement } from 'react';
import { Button, ButtonGroup, Stack, Typography } from '@mui/material';
import { MuiExGrid } from '@ex-grid/mui';
import { columns, kindOf, leadingCounts, source } from './PinnedTotalsParts';

// Three hundred positions and a totals line the source puts after them. The totals line is held at the bottom edge,
// and the first rows of the result under the header as many as the buttons say (ADR-0600).
export default function PinnedTotalsMui(): ReactElement {
    const [leading, setLeading] = useState(1);
    return (
        <>
            <Stack direction="row" spacing={2} sx={{ alignItems: 'center', mb: 1.5 }}>
                <Typography variant="body2">Rows held under the header</Typography>
                <ButtonGroup size="small" variant="outlined">
                    {leadingCounts.map(count => (
                        <Button key={count} variant={count === leading ? 'contained' : 'outlined'} aria-pressed={count === leading}
                            onClick={() => { setLeading(count); }}>{count}</Button>
                    ))}
                </ButtonGroup>
            </Stack>
            <MuiExGrid source={source} columns={columns} rowKind={kindOf} pinnedRowCount={leading} pinnedTrailingRowCount={1}
                viewportHeight={360} viewportWidth="stretch" />
        </>
    );
}
