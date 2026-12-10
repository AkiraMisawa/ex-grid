import { useCallback, useState } from 'react';
import { GridSource, type EditVerdict, type GridColumn, type GridEditIntent, type GridPasteIntent, type GridRefusal } from '@ex-grid/core';
import { typedWholeNumber } from './TypedNumber';

/** A line of an order ticket: a record once it has a kind, and until then a blank line to type one into. */
export interface EntryLine {
    readonly line: number;
    readonly kind: string;
    readonly instrument: string;
    readonly quantity: number | undefined;
}

const isBlank = (line: EntryLine): boolean => line.kind === '';

// Six records with four blank lines below them.
const sample = (): EntryLine[] => [
    { line: 1, kind: 'Buy', instrument: 'UST 10Y', quantity: 5000 },
    { line: 2, kind: 'Sell', instrument: 'Bund 5Y', quantity: 2500 },
    { line: 3, kind: 'Buy', instrument: 'Gilt 30Y', quantity: 1200 },
    { line: 4, kind: 'Buy', instrument: 'JGB 10Y', quantity: 8000 },
    { line: 5, kind: 'Sell', instrument: 'CDX IG', quantity: 3000 },
    { line: 6, kind: 'Buy', instrument: 'SPX Dec', quantity: 400 },
    ...[7, 8, 9, 10].map(line => ({ line, kind: '', instrument: '', quantity: undefined })),
];

const kinds: Partial<Record<string, string>> = { BUY: 'Buy', SELL: 'Sell' };
const kindOf = (text: string): string | undefined => kinds[text.trim().toUpperCase()];

const kindRule = (_: EntryLine, text: string): EditVerdict =>
    (kindOf(text) === undefined ? { kind: 'reject', message: `'${text}' is not a kind: type Buy or Sell` } : { kind: 'accept' });

const quantityRule = (_: EntryLine, text: string): EditVerdict =>
    (typedWholeNumber(text) === undefined ? { kind: 'reject', message: `'${text}' is not a whole number` } : { kind: 'accept' });

const columns: readonly GridColumn<EntryLine>[] = [
    { name: 'Line', type: 'number', value: l => l.line, width: 70, align: 'left' },
    // A blank line takes its kind, and a record's kind is fixed.
    { name: 'Kind', type: 'text', value: l => l.kind, width: 110, editable: isBlank, validate: kindRule },
    // A record takes the rest, and a blank line takes none of it until it has a kind.
    { name: 'Instrument', type: 'text', value: l => l.instrument, width: 140, editable: l => !isBlank(l) },
    { name: 'Quantity', type: 'number', value: l => l.quantity, width: 110, editable: l => !isBlank(l), validate: quantityRule },
];

// A new object with one value changed, or undefined for text the column cannot hold.
function edited(line: EntryLine, column: string, text: string): EntryLine | undefined {
    switch (column) {
        case 'Kind': { const kind = kindOf(text); return kind === undefined ? undefined : { ...line, kind }; }
        case 'Instrument': return { ...line, instrument: text };
        case 'Quantity': { const quantity = typedWholeNumber(text); return quantity === undefined ? undefined : { ...line, quantity }; }
        default: return undefined;
    }
}

/** The ticket the three Chromes show: six records with four blank lines below them. A column's `editable` asks the
 * row: a blank line takes typing in Kind alone, and a record takes it everywhere but Kind (ADR-0520). The handlers
 * are made once, since a handler made again on every render would be handed to the grid again each time. */
export function useEntryLines() {
    const [source] = useState(() => GridSource.from(sample()));
    const [message, setMessage] = useState('Type Buy or Sell into the Kind of a blank line, or a quantity into a record.');
    const [refused, setRefused] = useState('');

    // A kind typed into a blank line makes it a record: a new object, which answers the columns differently, so its
    // Kind is fixed from here on and its other cells take typing.
    const onEdit = useCallback((edit: GridEditIntent<EntryLine>) => {
        const written = edited(edit.row, edit.column, edit.value);
        if (written === undefined) throw new Error(`The rule for ${edit.column} accepted '${edit.value}', which the column cannot hold.`);
        source.replaceRow(edit.row, written);
        setRefused('');
        setMessage(edit.column === 'Kind'
            ? `Line ${String(written.line)} is now a record: its kind is fixed, and its instrument and quantity take typing.`
            : `Line ${String(written.line)}: ${edit.column} written.`);
    }, [source]);

    // The grid has asked every row of the target before this is raised: no cell here is one its line refuses. Each
    // cell is resolved to its row before any row is replaced.
    const onPaste = useCallback((paste: GridPasteIntent) => {
        const { window, windowStart } = source.snapshot();
        const latest = new Map<EntryLine, EntryLine>();
        let count = 0;
        for (const range of paste.plan.targets) {
            for (let row = range.topRow; row < range.topRow + range.rowCount; row++) {
                const line = window[row - windowStart];
                if (line === undefined) throw new RangeError(`The source does not hold row ${String(row)}.`);
                for (let column = range.leftColumn; column < range.leftColumn + range.columnCount; column++) {
                    const name = columns[column]?.name;
                    if (name === undefined) throw new RangeError(`There is no column ${String(column)}.`);
                    const text = paste.valueFor({ row, column });
                    const written = edited(latest.get(line) ?? line, name, text);
                    if (written === undefined) {
                        paste.refuse();
                        setMessage(`Nothing written: '${text}' is not a value ${name} holds.`);
                        return;
                    }
                    latest.set(line, written);
                    count++;
                }
            }
        }
        for (const [before, after] of latest) source.replaceRow(before, after);
        setRefused('');
        setMessage(`${String(count)} cell(s) written.`);
    }, [source]);

    // The grid has said the refusal already, naming the cell; the event names the rule.
    const onRefused = useCallback((refusal: GridRefusal<EntryLine>) => {
        if (refusal.kind === 'paste') setRefused(`Refused whole: ${refusal.reason}.`);
    }, []);

    return { source, columns, message, refused, onEdit, onPaste, onRefused };
}
