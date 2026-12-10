// Layer 1: what a write's target is asked where a column's `editable` asks the row (ADR-0520 sections 3 and 4).
import { describe, expect, it } from 'vitest';
import { firstCellNotEditable, targetRowsToAsk } from '../src/clipboard/cell-editable';
import { resolveColumns, type GridColumn } from '../src/dom/grid-column';
import { selectionRange } from '../src/selection/range';

interface Line {
    readonly blank: boolean;
}

// Column 1 asks the row, and takes a write on a blank line only; column 3 asks, and takes one on a record only.
const asking = new Map<number, (line: Line) => boolean>([[1, line => line.blank], [3, line => !line.blank]]);
const asksRow = (column: number): boolean => asking.has(column);
const answerOf = (column: number): ((line: Line) => boolean) | undefined => asking.get(column);
// Rows 0 to 4 are records, rows 5 to 9 blank lines.
const lineAt = (row: number): Line => ({ blank: row >= 5 });

describe('the rows a write\'s target is asked of', () => {
    it('ADR-0520 section 4: a target in columns that ask no row asks nothing, however many rows it covers', () => {
        expect(targetRowsToAsk([selectionRange(0, 0, 1_000_000, 1), selectionRange(0, 2, 1_000_000, 1)], asksRow)).toEqual({ runs: [], cellCount: 0 });
    });

    it('ADR-0520 section 4: each range that covers a column that asks gives its rows, and its cells in those columns are counted', () => {
        const ask = targetRowsToAsk([selectionRange(2, 0, 3, 2), selectionRange(40, 2, 10, 1), selectionRange(7, 1, 5, 3)], asksRow);
        expect(ask).toEqual({ runs: [{ start: 2, count: 3 }, { start: 7, count: 5 }], cellCount: 3 + (5 * 2) });
    });
});

describe('the first cell of a target that is not Editable by its row', () => {
    it('ADR-0520 section 3: every row answering yes, there is none', () => {
        expect(firstCellNotEditable([selectionRange(5, 0, 5, 3)], answerOf, lineAt)).toBeUndefined();
    });

    it('ADR-0520 section 3: it is the first reading range by range, row by row, and then by column', () => {
        // Rows 3 and 4 are records, which column 1 takes no write on; rows 5 and 6 are blank, which column 3 takes none on.
        expect(firstCellNotEditable([selectionRange(3, 0, 4, 4)], answerOf, lineAt)).toEqual({ row: 3, column: 1 });
        expect(firstCellNotEditable([selectionRange(5, 0, 2, 4)], answerOf, lineAt)).toEqual({ row: 5, column: 3 });
        expect(firstCellNotEditable([selectionRange(6, 1, 1, 1), selectionRange(8, 3, 1, 1), selectionRange(1, 1, 1, 1)], answerOf, lineAt)).toEqual({ row: 8, column: 3 });
    });

    it('ADR-0520 section 4: a row is read only where a column of its range asks', () => {
        const read: number[] = [];
        const rowAt = (row: number): Line => {
            read.push(row);
            return lineAt(row);
        };
        expect(firstCellNotEditable([selectionRange(0, 0, 50, 1), selectionRange(5, 1, 2, 1)], answerOf, rowAt)).toBeUndefined();
        expect(read).toEqual([5, 6]);
    });
});

const column = (editable: GridColumn<Line>['editable']): GridColumn<Line> => ({
    name: 'Kind', type: 'text', value: line => String(line.blank), ...(editable === undefined ? {} : { editable }),
});

describe('a column whose editable asks the row', () => {
    it('ADR-0520 section 1: it is an Editable column, with the row\'s answer beside it, and a column that answers for every row has none', () => {
        const [byRow, always, never] = resolveColumns([
            column(line => line.blank), { ...column(true), name: 'Amount' }, { ...column(undefined), name: 'Id' },
        ]);
        expect([byRow?.editable, byRow?.editableOf?.({ blank: true }), byRow?.editableOf?.({ blank: false })]).toEqual([true, true, false]);
        expect([always?.editable, always?.editableOf, never?.editable, never?.editableOf]).toEqual([true, undefined, false, undefined]);
    });

    it('ADR-0520 section 1: an answer that is neither true nor false throws where it is asked, naming the column', () => {
        const [resolved] = resolveColumns([column((() => undefined) as unknown as (line: Line) => boolean)]);
        expect(() => resolved?.editableOf?.({ blank: true })).toThrow(new TypeError("Column 'Kind': editable answers true or false for a row, not undefined (ADR-0520)."));
    });

    it('ADR-0520 section 1: anything but true, false or a function is refused where the columns are handed over', () => {
        expect(() => resolveColumns([column('yes' as unknown as boolean)]))
            .toThrow(new TypeError("Column 'Kind': editable is true or false, or a function of the row that answers one (ADR-0520)."));
    });

    it('ADR-0520 section 1 / ADR-0020: a Template Column refuses the function as it refuses true', () => {
        expect(() => resolveColumns([{ ...column(line => line.blank), template: () => () => undefined }])).toThrow(/is editable and paints a template/u);
    });
});
