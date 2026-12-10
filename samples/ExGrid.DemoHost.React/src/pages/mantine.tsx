import { useCallback, useMemo, useRef, useState, type ReactElement } from 'react';
import { MantineProvider } from '@mantine/core';
import { Temporal } from 'temporal-polyfill';
import { actionColumn, EditorCompletion, GridSource, type GridColumn, type GridDensity, type GridEditIntent } from '@ex-grid/core';
import { MantineExGrid } from '@ex-grid/mantine';
// Mantine's styles and the Wrapper's, as text this page writes into a <style> of its own and takes away when it
// goes: the other pages, the bare grid's fixtures, stay bare, and a spec file's document is the one it booted
// with once the page is left (ADR-0056).
import mantineStyles from '@mantine/core/styles.css?inline';
import wrapperStyles from '../../../../packages/mantine/styles.css?inline';
import { DemoNav } from '../demo-nav';
import { useQuery } from '../router';
import { tradeWindow, type DemoTrade } from '../demo-data';

const rows = tradeWindow(200, 11);

// The day alone: a trade date's time is always midnight.
function isoDate(value: unknown): string {
    if (!(value instanceof Temporal.PlainDateTime)) throw new TypeError('A trade date is a PlainDateTime.');
    return value.toPlainDate().toString();
}

// Held once, never rebuilt per render (ADR-0003). Book offers the filter panel; Trader edits, with completion.
const columns: readonly GridColumn<DemoTrade>[] = Object.freeze([
    { name: 'Book', type: 'text', value: (r: DemoTrade) => r.book, width: 120, filterUi: 'both' },
    { name: 'Trader', type: 'text', value: (r: DemoTrade) => r.trader, width: 120, editable: true },
    { name: 'Notional', type: 'number', value: (r: DemoTrade) => r.notional, width: 140 },
    { name: 'TradeDate', type: 'date', value: (r: DemoTrade) => r.tradeDate, header: 'Trade date', width: 140, format: isoDate },
    // The Action Column's button, which the Wrapper paints in its theme's colours and leaves the box of (ADR-0030).
    actionColumn<DemoTrade>('Open', [{ name: 'open', label: 'Open' }], { width: 80 }),
]);

const traders = [...new Set(rows.map(row => row.trader))].toSorted();

// The trader names that begin with what is typed, the whole text replaced by the one accepted (ADR-0051): the
// completion list the Wrapper draws in Mantine's theme. Trader is the one column that edits, so every edit is a
// trader's name.
function completeTrader(text: string): EditorCompletion | undefined {
    const typed = text.trim().toLowerCase();
    if (typed.length === 0) return undefined;
    const candidates = traders.filter(name => name.toLowerCase().startsWith(typed))
        .map(name => ({ label: name, start: 0, length: text.length, insert: name }));
    return new EditorCompletion({ candidates });
}

/** The page /mantine, React's alone: ExGrid inside @ex-grid/mantine's Paper under a MantineProvider, its Chrome
 * Mantine's components, and the buttons layer 3 drives (ADR-0390 section 7): the scheme, the Density, the square
 * corners. The provider keeps its scheme and its variables on this page's own element, not on the document. */
export function MantineDemo(): ReactElement {
    const [scope, setScope] = useState<HTMLDivElement | null>(null);
    const [dark, setDark] = useState(false);
    const [density, setDensity] = useState<GridDensity>('compact');
    const [square, setSquare] = useState(false);
    const [edited, setEdited] = useState('none');
    // /mantine?late=1 answers each Edit Intent only when the Answer button is pressed, and writes the row then: a
    // commit stays pending for as long as layer 3 needs to type behind it under the Wrapper's Chrome (ADR-0380 section
    // 3, issue #574). Without it an edit is only named in the status line, as it always was.
    const late = useQuery('late') === '1';
    const source = useMemo(() => GridSource.from(rows), []);
    const rootOf = useCallback((): HTMLElement => {
        if (scope === null) throw new Error('Internal: the provider is drawn only inside its element.');
        return scope;
    }, [scope]);
    // The answers owed, oldest first, and how many: the button answers one.
    const owed = useRef<(() => void)[]>([]);
    const [waiting, setWaiting] = useState(0);
    const onEdit = useCallback((intent: GridEditIntent<DemoTrade>): Promise<void> | undefined => {
        if (!late) {
            setEdited(`${intent.column} = ${intent.value}`);
            return undefined;
        }
        return new Promise<void>(resolve => {
            owed.current.push(() => {
                source.replaceRow(intent.row, { ...intent.row, trader: intent.value });
                setEdited(`${intent.column} = ${intent.value}`);
                resolve();
            });
            setWaiting(owed.current.length);
        });
    }, [source, late]);
    const answer = useCallback(() => {
        const next = owed.current.shift();
        if (next === undefined) throw new Error('No commit waits for an answer.');
        setWaiting(owed.current.length);
        next();
    }, []);
    return (
        <>
            <style>{mantineStyles}{wrapperStyles}</style>
            <DemoNav route="mantine" />
            <h1>@ex-grid/mantine — the Wrapper, under Mantine&apos;s theme</h1>
            <div className="demo-toolbar">
                <button id="toggle-dark" type="button" onClick={() => { setDark(on => !on); }}>Toggle dark mode</button>
                <button id="toggle-dense" type="button" onClick={() => { setDensity(at => (at === 'compact' ? 'standard' : 'compact')); }}>Toggle density</button>
                <button id="toggle-square" type="button" onClick={() => { setSquare(on => !on); }}>Toggle square</button>
                {/* A press that leaves the keyboard where it is, in the grid, as a toolbar's button does. */}
                {late ? <button id="answer-edit" type="button" disabled={waiting === 0} onMouseDown={event => { event.preventDefault(); }} onClick={answer}>Answer the commit</button> : null}
            </div>
            <p className="demo-status">
                <span id="edit-status">Edited: {edited}</span>
                <span id="dark-status">Dark: {dark ? 'True' : 'False'}</span>
                <span id="density-status">Density: {density}</span>
                {late ? <span id="answer-status">Commits waiting: {waiting}</span> : null}
            </p>
            <div ref={setScope} className="demo-mantine">
                {scope === null ? null : (
                    <MantineProvider
                        forceColorScheme={dark ? 'dark' : 'light'}
                        getRootElement={rootOf}
                        cssVariablesSelector=".demo-mantine"
                        deduplicateCssVariables={false}>
                        <MantineExGrid
                            className="demo-paper-a"
                            withBorder
                            shadow="sm"
                            striped
                            highlightOnHover
                            {...(square ? { radius: 0 } : {})}
                            density={density}
                            columns={columns}
                            source={source}
                            viewportHeight={240}
                            viewportWidth={640}
                            highlightFocusRow
                            temporal={Temporal}
                            completeEditorText={completeTrader}
                            onEdit={onEdit} />
                    </MantineProvider>
                )}
            </div>
        </>
    );
}
