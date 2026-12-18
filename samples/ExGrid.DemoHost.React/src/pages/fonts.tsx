import { useState, type ReactElement } from 'react';
import type { GridColumn } from '@ex-grid/core';
import { ExGrid } from '@ex-grid/react';
import { ExPivot } from '@ex-grid/pivot-react';
import { RecordPivotSource } from '@ex-grid/pivot-engine';
import { CellAddress, CellRange, Culture, NumberFormat, SheetEdit, Workbook, type WorkbookDocument } from '@ex-grid/sheet-engine';
import { ExSheet } from '@ex-grid/sheet-react';
import { DemoNav } from '../demo-nav';
import { demoPivotFields, demoPivotFirstLayout, demoPivotTrades } from '../pivot-data';
// Roboto, as the Blazor hosts serve it: the face that arrives after the first paint, at the press of a button.
import robotoLatin from '../../../../dotnet/samples/ExGrid.DemoPages/wwwroot/fonts/roboto/roboto-latin.woff2?url';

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

// The face's family, and the fallback the grid paints and measures until it arrives.
const lateFamily = '"Late Face", monospace';
const lateFont = Object.freeze({ sizePx: 16, family: lateFamily });

// ExSheet and ExPivot at a size no Density has (ADR-0630's note of 2026-12-18, issue #637).
const otherFont = Object.freeze({ sizePx: 18 });

/** A sheet whose column A holds the amounts of the grids above, formatted so that one too wide shows ####, never a
 * shorter form of itself: General would turn a long one into an exponent. */
function amountsBook(): WorkbookDocument {
    const sheet = 'Sheet1';
    const workbook = new Workbook(Culture.of('en-US'), [sheet]);
    rows.forEach((row, r) => { workbook.do(sheet, SheetEdit.enter(new CellAddress(r, 0), String(row.amount))); });
    workbook.do(sheet, SheetEdit.setNumberFormat(CellRange.parse(`A1:A${String(rows.length)}`), NumberFormat.parse('#,##0')));
    return workbook.toDocument();
}
const book = amountsBook();
const sheetSize = Object.freeze({ rows: rows.length, columns: 3 });

// Made once: a new source is a refresh. The demo trades' P&L by region and desk, across products.
const pivotSource = new RecordPivotSource(demoPivotTrades(), demoPivotFields);
const pivotLayout = demoPivotFirstLayout();

/** Loads the late face: Roboto, set 40% larger, so its figures are plainly wider than the fallback's. Resolves to its
 * status once the browser has it. */
async function loadLateFace(): Promise<FontFaceLoadStatus> {
    // `size-adjust` is in every browser this host runs in, and not yet in TypeScript's FontFaceDescriptors.
    const descriptors = { display: 'block', sizeAdjust: '140%' } as const;
    const face = new FontFace('Late Face', `url(${robotoLatin})`, descriptors);
    document.fonts.add(face);
    await face.load();
    return face.status;
}

/** The page /fonts of the React host: grids given a font, judging #### by what they paint (ADR-0630). */
export function Fonts(): ReactElement {
    const [size, setSize] = useState(13);
    const [face, setFace] = useState('not loaded');
    return (
        <>
            <DemoNav route="fonts" />
            <h1>Fonts</h1>
            <p>
                Grids given a font (ADR-0630). The browser measures each font once per page, at its size and in its
                family, and each grid shows <code>####</code> where an amount does not fit by the widths of the font it
                paints. Switch the first grid&apos;s size: the amounts that fit change with it. The two grids below it
                stand side by side at 12px and 16px, the second in a container that spaces its letters, which a grid
                given a font paints without, as its font was read.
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
                <div id="font-large" style={{ letterSpacing: '0.1em' }}>
                    <ExGrid columns={columns} rows={rows} font={{ sizePx: 16 }} rowHeight={24} viewportHeight={760} viewportWidth={200} />
                </div>
            </div>
            <p className="demo-status">
                A web face that arrives after the first paint: the grid below measures its fallback, then measures again
                when the browser reports the face loaded, and judges <code>####</code> by the face it now paints.{' '}
                <button id="font-web-load" type="button" onClick={() => {
                    setFace('loading');
                    loadLateFace().then(setFace, (error: unknown) => { setFace(`failed: ${String(error)}`); });
                }}>Load the face</button>{' '}
                <span id="font-web-status">Face: {face}</span>
            </p>
            <div id="font-web">
                <ExGrid columns={columns} rows={rows} font={lateFont} rowHeight={24} viewportHeight={760} viewportWidth={200} />
            </div>
            <p>
                A sheet and a pivot at 18px, a size no Density has: each measures its font as a grid does, and sizes its
                columns and judges <code>####</code> by it.
            </p>
            <div id="font-sheet">
                <ExSheet document={book} font={otherFont} sheetSize={sheetSize} viewportHeight={1100} viewportWidth={420} showSheetTabs={false} />
            </div>
            <div id="font-pivot" style={{ marginTop: 16 }}>
                <ExPivot source={pivotSource} layout={pivotLayout} font={otherFont} rowHeight={28} viewportHeight={560} />
            </div>
        </>
    );
}
