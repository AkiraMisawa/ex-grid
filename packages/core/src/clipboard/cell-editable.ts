// What a write's target is asked where a column's `editable` asks the row (ADR-0520). The column's own
// declaration is judged by the paste and fill rules, without a row; these judge the cells of the columns that
// ask, once a plan names the target. They hold no rows: the grid hands them the rows it has, or has read.

import type { CellPosition } from '../selection/cell';
import type { SelectionRange } from '../selection/range';
import type { RowRange } from '../viewport/row-range';

/** The rows a write's target is to be asked of (ADR-0520 section 4). */
export interface TargetRowsToAsk {
    /** The rows of each target range that covers a column that asks the row, in the target's order. Empty
     * where no range covers one: the write asks nothing. */
    readonly runs: readonly RowRange[];
    /** How many cells are to be judged: each such range's rows times its columns that ask. It is what the
     * copy's cell cap is held against. */
    readonly cellCount: number;
}

/** The rows `targets` must be asked of: those of every range that covers a column `asksRow` names. */
export function targetRowsToAsk(targets: readonly SelectionRange[], asksRow: (column: number) => boolean): TargetRowsToAsk {
    const runs: RowRange[] = [];
    let cellCount = 0;
    for (const range of targets) {
        let asking = 0;
        for (let offset = 0; offset < range.columnCount; offset++) {
            if (asksRow(range.leftColumn + offset)) asking++;
        }
        if (asking === 0) continue;
        runs.push(Object.freeze({ start: range.topRow, count: range.rowCount }));
        cellCount += range.rowCount * asking;
    }
    return Object.freeze({ runs: Object.freeze(runs), cellCount });
}

/**
 * The first cell of `targets` that is not Editable by its row, reading range by range, row by row, or
 * `undefined` where every row answers yes. `answerOf` is a column's question of the row, `undefined` for a
 * column that asks none; `rowAt` is the row at a position, asked only for the rows {@link targetRowsToAsk} names.
 */
export function firstCellNotEditable<Row>(
    targets: readonly SelectionRange[],
    answerOf: (column: number) => ((row: Row) => boolean) | undefined,
    rowAt: (row: number) => Row,
): CellPosition | undefined {
    for (const range of targets) {
        const asking: { readonly column: number; readonly answer: (row: Row) => boolean }[] = [];
        for (let offset = 0; offset < range.columnCount; offset++) {
            const column = range.leftColumn + offset;
            const answer = answerOf(column);
            if (answer !== undefined) asking.push({ column, answer });
        }
        if (asking.length === 0) continue;
        for (let offset = 0; offset < range.rowCount; offset++) {
            const row = range.topRow + offset;
            const held = rowAt(row);
            for (const { column, answer } of asking) {
                if (!answer(held)) return Object.freeze({ row, column });
            }
        }
    }
    return undefined;
}
