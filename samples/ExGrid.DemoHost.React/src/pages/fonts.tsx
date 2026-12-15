import { useState, type ReactElement } from 'react';
import type { GridColumn } from '@ex-grid/core';
import { ExGrid } from '@ex-grid/react';
import { DemoNav } from '../demo-nav';

/** One row of this page: an amount of `digits` digits. */
interface AmountRow {
    readonly digits: number;
    readonly amount: number;
}

/** The sizes the first grid is offered in. */
const sizes: readonly number[] = Object.freeze([11, 13, 18]);

// Amounts of one to fifteen digits, each signed both ways: some fit the column at every size, and some at none.
// Held once, never rebuilt per render (ADR-0003).
const rows: readonly AmountRow[] = Object.freeze(Array.from({ length: 30 }, (_, i): AmountRow => {
    const digits = Math.floor(i / 2) + 1;
    const amount = Number('123456789012345'.slice(0, digits));
    return { digits, amount: i % 2 === 0 ? amount : -amount };
}));

const columns: readonly GridColumn<AmountRow>[] = Object.freeze([
    { name: 'Digits', type: 'number', value: (r: AmountRow) => r.digits, width: 60 },
    { name: 'Amount', type: 'number', value: (r: AmountRow) => r.amount, width: 110 },
]);

/** The page /fonts of the React host: grids given a font, judging #### by what they paint (ADR-0630). */
export function Fonts(): ReactElement {
    const [size, setSize] = useState(13);
    return (
        <>
            <DemoNav route="fonts" />
            <h1>Fonts</h1>
            <p>
                Grids given a font (ADR-0630). The browser measures each font once per page, at its size and in its
                family, and each grid shows <code>####</code> where an amount does not fit by the widths of the font it
                paints. Switch the first grid&apos;s size: the amounts that fit change with it. The two grids below it
                stand side by side at 12px and 16px.
            </p>
            <p className="demo-status">
                {sizes.map(px => (
                    <button key={px} id={`font-${String(px)}`} type="button" onClick={() => { setSize(px); }}>{px}px</button>
                ))}{' '}
                <span id="font-status">Font: {size}px</span>
            </p>
            <div id="font-sized">
                <ExGrid columns={columns} rows={rows} font={{ sizePx: size }} rowHeight={26} viewportHeight={820} viewportWidth={200} />
            </div>
            <div style={{ display: 'flex', gap: 24, marginTop: 16 }}>
                <div id="font-small">
                    <ExGrid columns={columns} rows={rows} font={{ sizePx: 12 }} rowHeight={24} viewportHeight={760} viewportWidth={200} />
                </div>
                <div id="font-large">
                    <ExGrid columns={columns} rows={rows} font={{ sizePx: 16 }} rowHeight={24} viewportHeight={760} viewportWidth={200} />
                </div>
            </div>
        </>
    );
}
