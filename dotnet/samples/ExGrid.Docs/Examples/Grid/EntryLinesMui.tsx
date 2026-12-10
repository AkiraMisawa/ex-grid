import type { ReactElement } from 'react';
import { Typography } from '@mui/material';
import { MuiExGrid } from '@ex-grid/mui';
import { useEntryLines } from './EntryLinesDesk';

// A blank line takes typing in Kind alone, and a record everywhere but Kind: each column's `editable` asks the row.
export default function EntryLinesMui(): ReactElement {
    const ticket = useEntryLines();
    return (
        <>
            <MuiExGrid source={ticket.source} columns={ticket.columns} pinnedColumnCount={1} onEdit={ticket.onEdit} onPaste={ticket.onPaste}
                onRefused={ticket.onRefused} viewportHeight={380} viewportWidth="stretch" />
            <Typography variant="body2" sx={{ mt: 1.5 }} role="status">{ticket.message}</Typography>
            {/* Not a live region: the grid has said the refusal already, and this only shows which rule it was. */}
            <Typography variant="body2">{ticket.refused}</Typography>
        </>
    );
}
