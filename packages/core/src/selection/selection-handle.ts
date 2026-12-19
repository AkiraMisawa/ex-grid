// Where the Selection Handle stands, and what a drag of it makes of the Selection (ADR-0045 Q6/Q15/Q17, ADR-0700).
// Pure and stateless: the grid holds the drag, and this answers where the handle is and what a cell reached means.
//
// The handle moves the Extent while the Focus stays, so it stands at the corner of the range that lies across from
// the Focus: where the Extent is. A range of whole columns keeps its whole columns as it moves, and a range of whole
// rows its whole rows (RT-5: a whole axis is never turned into a finite rectangle). A disjoint Selection has no
// handle (Q17), and neither has every cell, which has nowhere left to move to.

import { cell, type CellPosition, type GridExtent } from './cell';
import { bottomRow, rightColumn, spansEveryColumn, spansEveryRow, type SelectionRange } from './range';
import type { Selection } from './selection';

/** The side of its range, across each axis, the Selection Handle stands on. */
export interface SelectionHandleCorner {
    readonly vertical: 'top' | 'bottom';
    readonly horizontal: 'left' | 'right';
    /** Whole columns: the handle is held at the readable area's top, below the header, and moves columns only. */
    readonly wholeColumns: boolean;
    /** Whole rows: the handle stands inside the range's first column, beside the Row Headings, and moves rows only. */
    readonly wholeRows: boolean;
}

/** The range the handle stands on and its corner, or `undefined` where there is none: a Selection of other than one
 * range, or one that is every cell. */
export function selectionHandleAt(selection: Selection, extent: GridExtent):
    { readonly range: SelectionRange; readonly corner: SelectionHandleCorner } | undefined {
    const { ranges, focus } = selection;
    if (ranges.length !== 1 || focus === undefined) return undefined;
    const range = ranges[0];
    if (range === undefined) return undefined;
    const wholeColumns = spansEveryRow(range, extent);
    const wholeRows = spansEveryColumn(range, extent);
    if (wholeColumns && wholeRows) return undefined;
    // Across from the Focus on each axis; a range one cell deep on an axis puts it on the far side, bottom or right.
    const vertical = wholeColumns || range.rowCount === 1 || focus.row !== bottomRow(range) ? 'bottom' : 'top';
    const horizontal = wholeRows || range.columnCount === 1 || focus.column !== rightColumn(range) ? 'right' : 'left';
    return Object.freeze({
        range,
        corner: Object.freeze({ vertical: wholeColumns ? 'top' : vertical, horizontal: wholeRows ? 'left' : horizontal, wholeColumns, wholeRows }),
    });
}

/** The cell whose corner the handle stands at. Its column decides the layer, and its row whether it is painted. */
export function selectionHandleCell(range: SelectionRange, corner: SelectionHandleCorner): CellPosition {
    return cell(
        corner.vertical === 'top' ? range.topRow : bottomRow(range),
        corner.horizontal === 'left' ? range.leftColumn : rightColumn(range));
}

/**
 * The Selection a drag of the handle makes with the finger over `at`: the Focus stays, and its range is drawn again to
 * `at`, which becomes the Extent. Whole columns stay whole columns and whole rows whole rows. `undefined` where the
 * Selection has no handle, which a drag that began on one never meets unless the Selection was changed under it.
 */
export function selectionHandleMove(selection: Selection, at: CellPosition, extent: GridExtent): Selection | undefined {
    const handle = selectionHandleAt(selection, extent);
    if (handle === undefined) return undefined;
    if (handle.corner.wholeColumns) return selection.extendToColumn(at.column, extent);
    if (handle.corner.wholeRows) return selection.extendToRow(at.row, extent);
    return selection.extendTo(at, extent);
}

/**
 * Where a Fill by touch stands its handle (ADR-0700 section 11): on the corner of the preview that lies furthest from the
 * source, bottom and right until the preview reaches above or to the left of it, so the handle follows the finger.
 * Whole columns keep it at the top and whole rows at the left, as the Selection Handle's are.
 */
export function touchFillHandleAt(source: SelectionRange, outline: SelectionRange | undefined, extent: GridExtent):
    { readonly range: SelectionRange; readonly corner: SelectionHandleCorner } {
    const range = outline ?? source;
    const wholeColumns = spansEveryRow(source, extent);
    const wholeRows = spansEveryColumn(source, extent);
    const vertical = wholeColumns || range.topRow < source.topRow ? 'top' : 'bottom';
    const horizontal = wholeRows || range.leftColumn < source.leftColumn ? 'left' : 'right';
    return Object.freeze({ range, corner: Object.freeze({ vertical, horizontal, wholeColumns, wholeRows }) });
}
