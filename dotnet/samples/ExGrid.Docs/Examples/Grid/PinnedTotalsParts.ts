import { GridSource, type GridColumn, type RowKind } from '@ex-grid/core';
import { samplePositions } from './Positions';

/** A line of the pinned-rows Example: a position, or the totals line the source puts after the result. */
export interface DeskTotal {
    readonly id: number | undefined;
    readonly kind: RowKind;
    readonly desk: string;
    readonly instrument: string;
    readonly quantity: number;
    readonly pnl: number;
}

/** The totals line after whatever the Filter and the Sort leave. The source asks for it again whenever the result
 * changes, so it always adds up what is shown. */
const totalsOf = (result: readonly DeskTotal[]): readonly DeskTotal[] => [{
    id: undefined,
    kind: 'total',
    desk: `Total (${String(result.length)})`,
    instrument: '',
    quantity: result.reduce((sum, line) => sum + line.quantity, 0),
    pnl: result.reduce((sum, line) => sum + line.pnl, 0),
}];

export const source = GridSource.from<DeskTotal>(
    samplePositions().map(p => ({ id: p.id, kind: 'detail', desk: p.desk, instrument: p.instrument, quantity: p.quantity, pnl: p.pnl })),
    { trailingRows: totalsOf });

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const money = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Held once: a new array on every render would paint every row again.
export const columns: readonly GridColumn<DeskTotal>[] = [
    { name: 'Id', type: 'number', value: l => l.id, width: 70, align: 'left' },
    { name: 'Desk', type: 'text', value: l => l.desk, width: 120 },
    { name: 'Instrument', type: 'text', value: l => l.instrument, width: 120 },
    { name: 'Quantity', type: 'number', value: l => l.quantity, width: 110, format: v => whole.format(v as number) },
    { name: 'Pnl', header: 'P&L', type: 'number', value: l => l.pnl, width: 140, format: v => money.format(v as number) },
];

/** Which lines are totals, so the grid draws them as such. */
export const kindOf = (line: DeskTotal): RowKind => line.kind;

/** How many of the result's first rows may be held under the header. */
export const leadingCounts = [0, 1, 2, 3] as const;
