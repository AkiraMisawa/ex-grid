import { useCallback, useEffect, useMemo, useState, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { MantineProvider } from '@mantine/core';
import { Temporal } from 'temporal-polyfill';
import { GridSource, type GridColumn, type GridEditIntent, type GridSource as Source } from '@ex-grid/core';
import { MantineExGrid } from '@ex-grid/mantine';
import { ExGrid } from '@ex-grid/react';
// Mantine's styles and the Wrapper's, as text the second window is given with its grid: its document starts
// empty, and this page's other pages stay bare (ADR-0056).
import mantineStyles from '@mantine/core/styles.css?inline';
import wrapperStyles from '../../../../packages/mantine/styles.css?inline';
import { DemoNav } from '../demo-nav';
import { tradeWindow, type DemoTrade } from '../demo-data';

// Held once, never rebuilt per render (ADR-0003).
const rows = tradeWindow(1_000, 7);

/** Whether `text` is a notional: a number, and nothing else. */
function notional(_row: DemoTrade, text: string): { kind: 'accept' } | { kind: 'reject'; message: string } {
    return text.trim() !== '' && Number.isFinite(Number(text)) ? { kind: 'accept' } : { kind: 'reject', message: `'${text}' is not a number.` };
}

// The day alone: a trade date's time is always midnight.
function isoDate(value: unknown): string {
    if (!(value instanceof Temporal.PlainDateTime)) throw new TypeError('A trade date is a PlainDateTime.');
    return value.toPlainDate().toString();
}

// Trader and Notional take typing, so the second window's grid opens a Cell Editor, the built-in one or the
// Wrapper's (issue #577).
const columns: readonly GridColumn<DemoTrade>[] = Object.freeze([
    { name: 'Book', type: 'text', value: (r: DemoTrade) => r.book, width: 120 },
    { name: 'Trader', type: 'text', value: (r: DemoTrade) => r.trader, width: 120, editable: true },
    { name: 'Notional', type: 'number', value: (r: DemoTrade) => r.notional, width: 140, editable: true, validate: notional },
    { name: 'TradeDate', type: 'date', value: (r: DemoTrade) => r.tradeDate, header: 'Trade date', width: 140, format: isoDate },
    { name: 'Confirmed', type: 'boolean', value: (r: DemoTrade) => r.confirmed, width: 120 },
]);

/** The Chrome the second window's grid is drawn with. */
type PopoutChrome = 'built-in' | 'mantine';

/** What the page holds: the window it opened, while that is open, and whether a grid is mounted in it. */
interface PoppedOut {
    readonly opened: Window | undefined;
    readonly mounted: boolean;
}

const closed: PoppedOut = Object.freeze({ opened: undefined, mounted: false });

/** The page /popout, which only this host has: a grid drawn in a second window this page opened, by this page's
 * script, as a docking layout pops a panel out. That window has a display scale and a zoom of its own, and the grid
 * is told its Device Pixel there, not here (ADR-0090's note of 2026-11-12). */
export function Popout(): ReactElement {
    const [{ opened, mounted }, setPoppedOut] = useState<PoppedOut>(closed);
    const [chrome, setChrome] = useState<PopoutChrome>('built-in');
    const [edited, setEdited] = useState('none');
    const source = useMemo(() => GridSource.from(rows), []);
    // The edit is the Consumer's to keep (ADR-0001): the row is replaced, and the grid in the other window repaints it.
    const onEdit = useCallback(({ row, column, value }: GridEditIntent<DemoTrade>) => {
        if (column === 'Trader') source.replaceRow(row, Object.freeze({ ...row, trader: String(value) }));
        else if (column === 'Notional') source.replaceRow(row, Object.freeze({ ...row, notional: Number(value) }));
        else throw new Error(`Internal: '${column}' takes no edit.`);
        setEdited(`${column} = ${String(value)}`);
    }, [source]);
    // The window goes with the page that opened it.
    useEffect(() => () => { opened?.close(); }, [opened]);

    const open = (): void => {
        const made = window.open('', 'ex-popout', 'popup,width=760,height=440');
        if (made === null) throw new Error('The browser refused the window: allow this page its pop-ups.');
        // The window's document starts empty, and a grid reads its stylesheet from the document it is in.
        for (const sheet of document.querySelectorAll('style, link[rel="stylesheet"]')) made.document.head.append(sheet.cloneNode(true));
        made.document.title = 'ExGrid in a window the page opened';
        made.addEventListener('pagehide', () => { setPoppedOut(closed); });
        setPoppedOut({ opened: made, mounted: false });
    };
    const toggle = (): void => { setPoppedOut(before => ({ opened: before.opened, mounted: !before.mounted })); };

    return (
        <>
            <DemoNav route="popout" />
            <h1>A grid in a window the page opened</h1>
            <p>
                Open a second window, then mount a grid in it. The grid is this page&apos;s component, drawn through a
                portal into the other window&apos;s document, so its script runs here and its element lives there. What
                the browser tells it — the Device Pixel above all, which follows the display that window is on and its
                own zoom — is that window&apos;s, never this one&apos;s (ADR-0090). Drag the window to a display of
                another scale, or zoom it, and its lines stay whole Device Pixels.
            </p>
            <p>
                Trader and Notional take typing there as they do here: the Cell Editor opens over the cell in the other
                window, under the built-in Chrome or Mantine&apos;s, and what it commits is reported below.
            </p>
            <div className="demo-toolbar">
                <button id="open-window" type="button" onClick={open} disabled={opened !== undefined}>Open the window</button>
                <button id="toggle-grid" type="button" onClick={toggle} disabled={opened === undefined}>
                    {mounted ? 'Dispose the grid' : 'Mount the grid'}
                </button>
                <button id="toggle-chrome" type="button" onClick={() => { setChrome(at => (at === 'built-in' ? 'mantine' : 'built-in')); }} disabled={mounted}>
                    Toggle the Chrome
                </button>
            </div>
            <p className="demo-status">
                <span id="popout-status">Window: {opened === undefined ? 'closed' : 'open'}. Grid: {mounted ? 'mounted' : 'not mounted'}.</span>{' '}
                <span id="chrome-status">Chrome: {chrome}.</span>{' '}
                <span id="edit-status">Edited: {edited}</span>
            </p>
            {opened !== undefined && mounted && createPortal(
                chrome === 'mantine'
                    ? <MantinePopout source={source} onEdit={onEdit} />
                    : <ExGrid columns={columns} source={source} rowHeight={24} viewportHeight={300} highlightHoverRow temporal={Temporal} onEdit={onEdit} />,
                opened.document.body,
            )}
        </>
    );
}

/** The grid under Mantine's Chrome, drawn in the second window with the styles it needs there. The provider keeps
 * its scheme and its variables on this grid's own element in that window, never on a document. */
function MantinePopout({ source, onEdit }: { readonly source: Source<DemoTrade>; readonly onEdit: (intent: GridEditIntent<DemoTrade>) => void }): ReactElement {
    const [scope, setScope] = useState<HTMLDivElement | null>(null);
    const rootOf = useCallback((): HTMLElement => {
        if (scope === null) throw new Error('Internal: the provider is drawn only inside its element.');
        return scope;
    }, [scope]);
    return (
        <>
            <style>{mantineStyles}{wrapperStyles}</style>
            <div ref={setScope} className="demo-mantine">
                {scope === null ? null : (
                    <MantineProvider forceColorScheme="light" getRootElement={rootOf} cssVariablesSelector=".demo-mantine" deduplicateCssVariables={false}>
                        <MantineExGrid withBorder columns={columns} source={source} rowHeight={24} viewportHeight={300} highlightHoverRow temporal={Temporal} onEdit={onEdit} />
                    </MantineProvider>
                )}
            </div>
        </>
    );
}
