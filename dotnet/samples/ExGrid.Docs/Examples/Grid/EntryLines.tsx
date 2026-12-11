import type { ReactElement } from 'react';
import { ExGrid } from '@ex-grid/react';
import { useEntryLines } from './EntryLinesDesk';

// A blank line takes typing in Kind alone, and a record everywhere but Kind: each column's `editable` asks the row.
export default function EntryLines(): ReactElement {
    const ticket = useEntryLines();
    return (
        <>
            <ExGrid source={ticket.source} columns={ticket.columns} pinnedColumnCount={1} onEdit={ticket.onEdit} onPaste={ticket.onPaste}
                onRefused={ticket.onRefused} viewportHeight={380} viewportWidth="stretch" />
            <p role="status">{ticket.message}</p>
            {/* Not a live region: the grid has said the refusal already, and this only shows which rule it was. */}
            <p style={{ marginTop: '4px' }}>{ticket.refused}</p>
        </>
    );
}
