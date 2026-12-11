import type { ReactElement } from 'react';
import { Typography } from '@mui/material';
import { MuiExGrid } from '@ex-grid/mui';
import { columns, useWithheldActions } from './WithheldActionsParts';

export default function WithheldActionsMui(): ReactElement {
    const { source, said, onAction, onRefused } = useWithheldActions();
    return (
        <>
            <MuiExGrid source={source} columns={columns} viewportHeight={300} viewportWidth="stretch" onAction={onAction} onRefused={onRefused} />
            <Typography variant="body2" role="status" sx={{ mt: 1.5 }}>{said}</Typography>
        </>
    );
}
