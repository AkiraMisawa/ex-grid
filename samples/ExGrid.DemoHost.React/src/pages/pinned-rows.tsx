import { useCallback, useState, type ReactElement } from 'react';
import { GridSource, type GridColumn, type GridEditIntent, type RowKind } from '@ex-grid/core';
import { ExGrid } from '@ex-grid/react';
import { DemoNav } from '../demo-nav';
import { useQuery } from '../router';

/** A line of the page's blotter: a trade, or the totals line the source puts after the result. */
interface BlotterLine {
    readonly id: number;
    readonly kind: RowKind;
    readonly desk: string;
    readonly instrument: string;
    readonly notional: number;
    readonly pnl: number;
}

const desks = ['Rates', 'Credit', 'FX', 'Equity', 'Commodity'];
const instruments = ['UST 10Y', 'Bund 5Y', 'CDX IG', 'EURUSD 3M', 'SPX Dec', 'Brent Feb', 'Gilt 30Y', 'USDJPY 1M'];

/** 2000 trades, every value computed from the line's number, so every load is the same. */
const trades = (): BlotterLine[] => Array.from({ length: 2000 }, (_, at): BlotterLine => ({
    id: at + 1,
    kind: 'detail',
    desk: desks[at % desks.length] ?? 'Rates',
    instrument: instruments[(at * 3) % instruments.length] ?? 'UST 10Y',
    notional: 1_000_000 + ((at * 7919) % 50) * 250_000,
    pnl: ((at * 4513) % 2001) - 1000,
}));

/** The totals line after whatever the Filter and the Sort leave, in their order (ADR-0600, section 7). */
const totalsOf = (result: readonly BlotterLine[]): readonly BlotterLine[] => [{
    id: 0,
    kind: 'total',
    desk: `Total (${String(result.length)})`,
    instrument: '',
    notional: result.reduce((sum, line) => sum + line.notional, 0),
    pnl: result.reduce((sum, line) => sum + line.pnl, 0),
}];

const isTrade = (line: BlotterLine): boolean => line.kind === 'detail';

// Grouped whole numbers, a minus before a loss, as the Blazor pages write them.
const grouped = (value: unknown): string => (typeof value === 'number' ? value.toLocaleString('en-US') : String(value));

// Held once, never rebuilt per render: a new array would paint every row again (ADR-0003).
const columns: readonly GridColumn<BlotterLine>[] = Object.freeze([
    { name: 'Id', type: 'number', value: (l: BlotterLine) => (isTrade(l) ? l.id : undefined), width: 60, align: 'left' },
    { name: 'Desk', type: 'text', value: (l: BlotterLine) => l.desk, width: 120 },
    { name: 'Instrument', type: 'text', value: (l: BlotterLine) => l.instrument, width: 120 },
    { name: 'Notional', type: 'number', value: (l: BlotterLine) => l.notional, width: 150, format: grouped, editable: isTrade },
    { name: 'PnL', type: 'number', value: (l: BlotterLine) => l.pnl, width: 100, format: grouped },
] satisfies GridColumn<BlotterLine>[]);

const kindOf = (line: BlotterLine): RowKind => line.kind;

/** Pinned Rows (ADR-0600): the result's first rows held under the header and its last rows held at the bottom edge
 * while the rest scroll between them. `?top=` and `?bottom=` set the counts (2 and 1 unless given). */
export function PinnedRows(): ReactElement {
    const top = Number(useQuery('top') ?? '2');
    const bottom = Number(useQuery('bottom') ?? '1');
    const [source] = useState(() => GridSource.from(trades(), { trailingRows: totalsOf }));
    const [editStatus, setEditStatus] = useState('—');

    const onEdit = useCallback((edit: GridEditIntent<BlotterLine>) => {
        if (edit.column !== 'Notional' || !/^\d+$/u.test(edit.value)) {
            edit.refuse(`'${edit.value}' is not a notional.`);
            return;
        }
        source.replaceRow(edit.row, { ...edit.row, notional: Number(edit.value) });
        setEditStatus(`trade ${String(edit.row.id)} Notional=${edit.value}`);
    }, [source]);

    return (
        <>
            <DemoNav route="pinned-rows" />
            <h1>Pinned Rows</h1>
            <p>
                Two thousand trades and a totals line the source puts after them. The first {top} rows stay under the header and
                the last {bottom} at the bottom edge while the others scroll between them (ADR-0600). They are rows of the result:
                a press, a drag, a copy and the keys reach them as any other row, Ctrl+Home and Ctrl+End take the scrolling rows to
                their start and end, and a Sort or a Filter changes which rows they are. The totals line is asked again from the
                result whenever it changes.
            </p>
            <p className="demo-status">
                <span id="edit-status">Edited: {editStatus}</span>
            </p>
            <ExGrid source={source} columns={columns} onEdit={onEdit} rowKind={kindOf}
                pinnedRowCount={top} pinnedTrailingRowCount={bottom}
                rowHeight={28} viewportHeight={360} viewportWidth={600} />
        </>
    );
}
