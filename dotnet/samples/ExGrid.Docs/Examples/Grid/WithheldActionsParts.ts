import { useCallback, useState } from 'react';
import { actionColumn, GridSource, type GridActionEvent, type GridColumn, type GridRefusal, type InMemoryGridSource } from '@ex-grid/core';

/** A line of the blotter: an order, or a blank line below the orders, kept for the next one. */
export interface OrderLine {
    readonly line: number;
    readonly instrument: string | undefined;
    readonly quantity: number | undefined;
    readonly status: 'New' | 'Approved' | 'Cancelled' | undefined;
}

const order = (line: number, instrument: string, quantity: number, status: OrderLine['status']): OrderLine => ({ line, instrument, quantity, status });
const blank = (line: number): OrderLine => ({ line, instrument: undefined, quantity: undefined, status: undefined });

const lines: readonly OrderLine[] = [
    order(1, 'UST 10Y', 2500, 'New'), order(2, 'Bund 5Y', 1200, 'Approved'), order(3, 'Gilt 30Y', 800, 'New'),
    order(4, 'JGB 10Y', 4000, 'Cancelled'), order(5, 'CDX IG', 1500, 'New'), order(6, 'SPX Dec', 300, 'Approved'),
    blank(7), blank(8), blank(9), blank(10),
];

// Held once: a column made again on every render is a new column, and every row would paint again.
export const columns: readonly GridColumn<OrderLine>[] = [
    { name: 'Line', type: 'number', value: o => o.line, width: 70, align: 'left' },
    { name: 'Instrument', type: 'text', value: o => o.instrument, width: 160 },
    { name: 'Quantity', type: 'number', value: o => o.quantity, width: 110 },
    { name: 'Status', type: 'text', value: o => o.status, width: 120 },
    // A blank line has nothing to open, so it carries no Open button at all.
    actionColumn<OrderLine>('Open', [{ name: 'open', label: 'Open' }], { actionAvailable: o => o.status !== undefined }),
    // A new order can be approved or cancelled; an approved one only cancelled, and Cancel keeps its place.
    actionColumn<OrderLine>('Review', [{ name: 'approve', label: 'Approve' }, { name: 'cancel', label: 'Cancel' }], {
        header: 'Review',
        actionAvailable: (o, action) => o.status === 'New' || (o.status === 'Approved' && action.name === 'cancel'),
    }),
];

// Keyed by its line, so an order approved is the same row in a new version, and only that row paints again.
const blotter = (): InMemoryGridSource<OrderLine> => GridSource.from(lines, { rowKey: o => o.line });

/** The blotter and what its actions do. The handlers are made once, since a handler made again on every render would
 * be handed to the grid again each time. */
export function useWithheldActions() {
    const [source] = useState(blotter);
    const [said, setSaid] = useState('Approve or cancel an order: the buttons its new state does not allow go, and the others stay where they were.');
    const onAction = useCallback(({ row, action }: GridActionEvent<OrderLine>) => {
        const named = `${String(row.line)} (${String(row.instrument)})`;
        if (action === 'approve') {
            source.replaceRow(row, { ...row, status: 'Approved' });
            setSaid(`Order ${named} approved: it can still be cancelled.`);
        } else if (action === 'cancel') {
            source.replaceRow(row, { ...row, status: 'Cancelled' });
            setSaid(`Order ${named} cancelled: nothing is left to review.`);
        } else {
            setSaid(`Opened order ${String(row.line)} (${String(row.instrument)}, ${String(row.status)}).`);
        }
    }, [source]);
    // A press on a button the row no longer offers does nothing, and says so.
    const onRefused = useCallback((refusal: GridRefusal<OrderLine>) => {
        if (refusal.kind === 'action' && refusal.reason === 'actionWithheld') {
            setSaid(`Nothing was done: line ${String(refusal.row?.line)} no longer offers ${refusal.action}.`);
        }
    }, []);
    return { source, said, onAction, onRefused };
}
