import { Temporal } from 'temporal-polyfill';
import type { GridColumn } from '@ex-grid/core';
import { createXlsxWriter, defaultStyles, firstCustomNumberFormat, type XlsxCellInput, type XlsxStyles } from '@ex-grid/data-xlsx';

// The files this page writes when its user asks for one: the grid's columns over the rows it is given, which are the
// source's whole result and not the rows the grid has painted. It is the page's own code, some seventy lines over
// @ex-grid/data-xlsx, because what a file holds is the page's to decide.

/** The rows as CSV (RFC 4180): values, not the text the cells show, so a program reads the file the same in every
 * locale. A number is written in plain digits and a date as ISO 8601. `typedByPeople` names the columns whose text
 * people typed: a spreadsheet reads `=1+1` in a CSV as a formula, so their text is written for one to read as text. */
export function csv<Row>(rows: readonly Row[], columns: readonly GridColumn<Row>[], typedByPeople: ReadonlySet<string>): string {
    const lines = [columns.map(column => quoted(column.header ?? column.name)).join(',')];
    for (const row of rows) {
        lines.push(columns.map(column => {
            const field = fieldOf(column, column.value(row));
            return quoted(typedByPeople.has(column.name) ? asText(field) : field);
        }).join(','));
    }
    return lines.map(line => `${line}\r\n`).join('');
}

/** Text a spreadsheet would read as a formula, written after a single quote, so that it reads text that begins with
 * a quote. Only for a column people type into: on a number it would turn `-5` into text. */
export function asText(text: string): string {
    return /^[=+\-@\t\r\n＝＋－＠]/.test(text) ? `'${text}` : text;
}

// A field with a comma, a quote or a line break is quoted, and a quote in it doubled.
function quoted(field: string): string {
    return /[,"\r\n]/.test(field) ? `"${field.replaceAll('"', '""')}"` : field;
}

function fieldOf<Row>(column: GridColumn<Row>, value: unknown): string {
    if (value === undefined || value === null) return '';
    if (column.type === 'text' && typeof value === 'string') return value;
    if (column.type === 'number' && typeof value === 'number' && Number.isFinite(value)) return String(value);
    if (column.type === 'date' && value instanceof Temporal.PlainDate) return value.toString();
    if (column.type === 'boolean' && typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
    // Said, not guessed: a value this page never taught the file to write.
    throw new TypeError(`The column '${column.name}' holds a value this export does not write.`);
}

/** The rows as an .xlsx workbook of one sheet, with the rows as an Excel Table: a number is a number Excel sums, a date
 * a date, and text is text, which Excel never evaluates whatever it begins with. `numberFormats` gives Excel's Number
 * Format for a column, by its name, as `#,##0`; a column without one is shown as Excel shows any number. */
export async function xlsx<Row>(sheetName: string, rows: readonly Row[], columns: readonly GridColumn<Row>[],
    numberFormats: ReadonlyMap<string, string>): Promise<Blob> {
    // A cell names its Number Format through a cell format of the styles part. 0 is the workbook's default; a date and
    // each format asked for get one of their own, from the first id a workbook may define.
    const formats = ['yyyy-mm-dd', ...new Set(numberFormats.values())];
    const styles: XlsxStyles = {
        ...defaultStyles,
        numberFormats: new Map(formats.map((format, at) => [firstCustomNumberFormat + at, format])),
        cellFormats: [
            ...defaultStyles.cellFormats,
            ...formats.map((_, at) => ({ numberFormatId: firstCustomNumberFormat + at, fontId: 0, fillId: 0, borderId: 0, alignment: null, protection: null })),
        ],
    };
    const styleOf = (column: GridColumn<Row>): number => {
        if (column.type === 'date') return 1;
        const format = numberFormats.get(column.name);
        return format === undefined ? 0 : 1 + formats.indexOf(format);
    };

    const book = createXlsxWriter({ styles });
    const sheet = book.addSheet(sheetName, [{ first: 0, last: columns.length - 1, width: 14 }]);
    const headers = columns.map(column => column.header ?? column.name);
    // A Table gives the file Excel's filter buttons and banded rows. It holds at least one row.
    if (rows.length > 0) sheet.addTable({ name: sheetName, headerRow: 0, firstColumn: 0, columns: headers, dataRows: rows.length });
    headers.forEach((text, at) => { sheet.write({ row: 0, column: at, type: 'sharedString', text }); });
    for (const [r, row] of rows.entries()) {
        columns.forEach((column, at) => {
            const cell = cellOf(r + 1, at, column, column.value(row), styleOf(column));
            if (cell !== undefined) sheet.write(cell);
        });
        // Let the writer deflate what it holds every thousand rows, so a large result is not held twice.
        if (r % 1_000 === 999) await sheet.flush();
    }
    return await book.complete();
}

// The day Excel counts dates from: a date in a cell is the number of days since it.
const dayZero = Temporal.PlainDate.from('1899-12-30');

function cellOf<Row>(row: number, at: number, column: GridColumn<Row>, value: unknown, styleIndex: number): XlsxCellInput | undefined {
    // An empty cell is no cell.
    if (value === undefined || value === null) return undefined;
    if (column.type === 'text' && typeof value === 'string') return { row, column: at, type: 'sharedString', text: value };
    if (column.type === 'number' && typeof value === 'number' && Number.isFinite(value)) return { row, column: at, type: 'number', value: String(value), styleIndex };
    if (column.type === 'date' && value instanceof Temporal.PlainDate) return { row, column: at, type: 'number', value: String(value.since(dayZero).days), styleIndex };
    if (column.type === 'boolean' && typeof value === 'boolean') return { row, column: at, type: 'boolean', value: value ? '1' : '0' };
    throw new TypeError(`The column '${column.name}' holds a value this export does not write.`);
}
