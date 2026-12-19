import { GridSource, cellTextMeasure, gridHeaderRequiredPx, type GridColumn, type GridTextOptions } from '@ex-grid/core';
import { samplePositions, type Position } from './Positions';

const positions = samplePositions();
const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const money = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const source = GridSource.from(positions);

export const sizes: readonly number[] = [11, 12, 13, 14, 16, 18];

// The text options the grid charges by: its Density and its font, with the document it is drawn in, and a Wrapper's
// defaults where one draws it.
export type FittedText = GridTextOptions & Required<Pick<GridTextOptions, 'density' | 'font' | 'document'>>;

// The width a column needs to show every one of `texts` whole and its header whole beside its ▾ and its sort mark, both
// charged as the grid charges them.
function roomFor(text: FittedText, header: string, texts: readonly string[]): number {
    const measure = cellTextMeasure(text.density, text);
    const widest = Math.max(...texts.map(figure => measure.textWidthPx(figure)));
    const headerPx = gridHeaderRequiredPx(header, { ...text, menuButton: true, sortable: true });
    return Math.ceil(Math.max(widest + 2 * measure.cellHorizontalPaddingPx, headerPx));
}

const quantities = positions.map(p => whole.format(p.quantity));
const pnls = positions.map(p => money.format(p.pnl));

// The columns, the figures 100px and 110px wide, or sized for every figure they show under `fitted`: the grid's own
// font, which the helpers measure in the document the grid is drawn in, as the grid does.
export function columnsFor(fitted: FittedText | undefined): readonly GridColumn<Position>[] {
    return [
        { name: 'Id', type: 'number', value: p => p.id },
        { name: 'Trader', type: 'text', value: p => p.trader },
        { name: 'Instrument', type: 'text', value: p => p.instrument },
        { name: 'Quantity', type: 'number', value: p => p.quantity, format: v => whole.format(v as number), width: fitted === undefined ? 100 : roomFor(fitted, 'Quantity', quantities) },
        { name: 'Pnl', type: 'number', value: p => p.pnl, header: 'P&L', format: v => money.format(v as number), width: fitted === undefined ? 110 : roomFor(fitted, 'P&L', pnls) },
    ];
}
