import { useCallback, useState, type ReactElement } from 'react';
import {
    GridSource, type EditDiscardReason, type GridColumn, type GridEditIntent, type GridPasteIntent, type GridRefusal, type GridReplaceRequest, type GridReplaceResult,
} from '@ex-grid/core';
import { ExGrid } from '@ex-grid/react';
import { DemoNav } from '../demo-nav';

/** A line of this page's ticket: a record once it has a kind, and until then a blank line to type one into. */
interface TicketLine {
    readonly line: number;
    readonly kind: string;
    readonly instrument: string;
    readonly quantity: number | undefined;
}

const isBlank = (line: TicketLine): boolean => line.kind === '';

/** Six records with four blank lines below them, as EditableRows.razor makes them. */
const ticket = (): TicketLine[] => [
    { line: 1, kind: 'Buy', instrument: 'UST 10Y', quantity: 5000 },
    { line: 2, kind: 'Sell', instrument: 'Bund 5Y', quantity: 2500 },
    { line: 3, kind: 'Buy', instrument: 'Gilt 30Y', quantity: 1200 },
    { line: 4, kind: 'Buy', instrument: 'JGB 10Y', quantity: 8000 },
    { line: 5, kind: 'Sell', instrument: 'CDX IG', quantity: 3000 },
    { line: 6, kind: 'Buy', instrument: 'SPX Dec', quantity: 400 },
    ...[7, 8, 9, 10].map(line => ({ line, kind: '', instrument: '', quantity: undefined })),
];

// Held once, never rebuilt per render: a new array would paint every row again (ADR-0003). Each editable column
// asks the row (ADR-0520): a blank line takes typing in Kind alone, and a record everywhere but Kind.
const columns: readonly GridColumn<TicketLine>[] = Object.freeze([
    { name: 'Line', type: 'number', value: (l: TicketLine) => l.line, width: 70, align: 'left' },
    { name: 'Kind', type: 'text', value: (l: TicketLine) => l.kind, width: 110, editable: isBlank },
    { name: 'Instrument', type: 'text', value: (l: TicketLine) => l.instrument, width: 140, editable: (l: TicketLine) => !isBlank(l) },
    { name: 'Quantity', type: 'number', value: (l: TicketLine) => l.quantity, width: 110, editable: (l: TicketLine) => !isBlank(l) },
] satisfies GridColumn<TicketLine>[]);

/** A new object with one value changed, identity being the change signal (ADR-0003); none where the column is not
 * one this page writes or the text is not a quantity. */
function edited(line: TicketLine, column: string, text: string): TicketLine | undefined {
    if (column === 'Kind') return { ...line, kind: text };
    if (column === 'Instrument') return { ...line, instrument: text };
    if (column !== 'Quantity' || !/^\d+$/u.test(text)) return undefined;
    return { ...line, quantity: Number(text) };
}

// The reason written as the Blazor page writes C#'s enum member, so one spec reads both.
const pascal = (name: string): string => name.charAt(0).toUpperCase() + name.slice(1);

export function EditableRows(): ReactElement {
    const [source] = useState(() => GridSource.from(ticket()));
    const [editStatus, setEditStatus] = useState('—');
    const [pasteStatus, setPasteStatus] = useState('—');
    const [pasteRefusedStatus, setPasteRefusedStatus] = useState('—');
    const [editDiscardedStatus, setEditDiscardedStatus] = useState('—');
    const [replaceStatus, setReplaceStatus] = useState('—');

    const onEdit = useCallback((edit: GridEditIntent<TicketLine>) => {
        const written = edited(edit.row, edit.column, edit.value);
        if (written === undefined) {
            edit.refuse(`'${edit.value}' is not a quantity.`);
            return;
        }
        source.replaceRow(edit.row, written);
        setEditStatus(`line ${String(written.line)} ${edit.column}=${edit.value}`);
    }, [source]);

    // The grid has asked every row of the target before this is raised (ADR-0520 section 3). Each cell is resolved
    // to its row before any row is replaced.
    const onPaste = useCallback((paste: GridPasteIntent) => {
        const { window, windowStart } = source.snapshot();
        const latest = new Map<TicketLine, TicketLine>();
        const cells: string[] = [];
        for (const range of paste.plan.targets) {
            for (let row = range.topRow; row < range.topRow + range.rowCount; row++) {
                const line = window[row - windowStart];
                if (line === undefined) throw new RangeError(`Row ${String(row)} is not held, though this page's source holds every row.`);
                for (let column = range.leftColumn; column < range.leftColumn + range.columnCount; column++) {
                    const name = columns[column]?.name;
                    if (name === undefined) throw new RangeError(`There is no column ${String(column)}.`);
                    const written = edited(latest.get(line) ?? line, name, paste.valueFor({ row, column }));
                    if (written === undefined) {
                        paste.refuse();
                        setPasteStatus(`refused by the page at line ${String(line.line)} ${name}`);
                        return;
                    }
                    latest.set(line, written);
                    cells.push(`${String(line.line)}:${name}`);
                }
            }
        }
        for (const [before, after] of latest) source.replaceRow(before, after);
        setPasteStatus(cells.join(' '));
    }, [source]);

    // Replace All (ADR-0332 section 3): GridSource.from plans every match through this page's own write of one cell.
    // Handed the columns, it asks each match's row as the grid would (ADR-0520 section 5), and writes every match or
    // none.
    const onReplace = useCallback((request: GridReplaceRequest): GridReplaceResult => {
        const { result } = source.replace(request, (line, column, text) => {
            const written = edited(line, column, text);
            return written === undefined ? { refusal: `'${text}' is not a quantity` } : { row: written };
        }, undefined, columns);
        setReplaceStatus(result.kind === 'replaced' ? `${String(result.count)} cells` : `refused, ${String(result.cells.length)} cells`);
        return result;
    }, [source]);

    const onRefused = useCallback((refusal: GridRefusal<TicketLine>) => {
        if (refusal.kind === 'paste') setPasteRefusedStatus(pascal(refusal.reason));
    }, []);

    const onEditDiscarded = useCallback((reason: EditDiscardReason) => { setEditDiscardedStatus(pascal(reason)); }, []);

    return (
        <>
            <DemoNav route="editable-rows" />
            <h1>Cells a row decides</h1>
            <p>
                Six records with four blank lines below them. Each editable column asks the row whether a cell takes a
                write (ADR-0520): a blank line takes typing in <i>Kind</i> alone, and a record takes it everywhere
                but <i>Kind</i>. A kind typed into a blank line makes it a record. A paste, a fill or a Delete that covers a
                cell whose line answers no is refused whole, and the grid names the cell. Ctrl+H replaces under the same rule.
            </p>
            <p className="demo-status">
                <span id="edit-status">Edited: {editStatus}</span>
                <span id="paste-status">Pasted: {pasteStatus}</span>
                {/* The grid's live region has said the refusal (ADR-0203): this shows the reason by name, and is not a
                    live region, which would say it a second time. */}
                <span id="paste-refused-status">Paste refused: {pasteRefusedStatus}</span>
                <span id="edit-discarded-status" role="status">Edit discarded: {editDiscardedStatus}</span>
                <span id="replace-status">Replaced: {replaceStatus}</span>
            </p>
            <ExGrid source={source} columns={columns} onEdit={onEdit} onPaste={onPaste} onRefused={onRefused} onEditDiscarded={onEditDiscarded}
                onReplace={onReplace}
                rowHeight={28} viewportHeight={340} viewportWidth={720} />
        </>
    );
}
