import type { ReactElement } from 'react';
import { Text } from '@mantine/core';
import { MantineExGrid } from '@ex-grid/mantine';
import { useEntryLines } from './EntryLinesDesk';

// A blank line takes typing in Kind alone, and a record everywhere but Kind: each column's `editable` asks the row.
export default function EntryLinesMantine(): ReactElement {
    const ticket = useEntryLines();
    return (
        <>
            <MantineExGrid withBorder source={ticket.source} columns={ticket.columns} pinnedColumnCount={1} onEdit={ticket.onEdit}
                onPaste={ticket.onPaste} onRefused={ticket.onRefused} viewportHeight={380} viewportWidth="stretch" />
            <Text size="sm" mt="sm" role="status">{ticket.message}</Text>
            {/* Not a live region: the grid has said the refusal already, and this only shows which rule it was. */}
            <Text size="sm">{ticket.refused}</Text>
        </>
    );
}
