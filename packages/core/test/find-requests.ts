// The Find and Replace requests a case writes, read for the "find", "replace" and "source" runners.
import type { GridFindRequest } from '../src/finding/find';
import type { GridFindAllRequest } from '../src/finding/find-all';
import type { GridReplaceRequest } from '../src/finding/replace';
import { readCell, readRanges, type CellText, type RangeText } from './cases';

export interface WrittenFind {
    readonly text: string;
    readonly from?: CellText;
    readonly backward?: boolean;
    readonly matchCase?: boolean;
    readonly wholeCell?: boolean;
    readonly scope?: readonly RangeText[];
    readonly columns?: readonly string[];
}

export interface WrittenFindAll {
    readonly text: string;
    readonly matchCase?: boolean;
    readonly wholeCell?: boolean;
    readonly scope?: readonly RangeText[];
    readonly columns?: readonly string[];
    readonly start: number;
    readonly count: number;
}

export interface WrittenReplace {
    readonly text: string;
    readonly replacement: string;
    readonly matchCase?: boolean;
    readonly wholeCell?: boolean;
    readonly scope?: readonly RangeText[];
    readonly columns?: readonly string[];
    readonly editable?: readonly string[];
    /** The columns that ask the row whether a cell takes a write (ADR-0520 section 5). */
    readonly rowEditable?: readonly string[];
    readonly version?: number;
}

/** A request as a case writes it: a key left out is off, the file's columns, or none. */
export function findRequestOf(written: WrittenFind, columns: readonly string[]): GridFindRequest {
    return {
        text: written.text,
        backward: flag(written.backward, 'backward'),
        matchCase: flag(written.matchCase, 'matchCase'),
        wholeCell: flag(written.wholeCell, 'wholeCell'),
        from: written.from === undefined ? undefined : readCell(written.from),
        scope: written.scope === undefined ? undefined : readRanges(written.scope),
        columns: written.columns === undefined ? columns : written.columns,
        rowSequenceVersion: 0,
    };
}

/** A Find All as a case writes it: a key left out is off, the file's columns, or none; the range is always written. */
export function findAllRequestOf(written: WrittenFindAll, columns: readonly string[]): GridFindAllRequest {
    if (typeof written.start !== 'number' || typeof written.count !== 'number') throw new Error('A Find All case writes its range: "start" and "count".');
    return {
        text: written.text,
        matchCase: flag(written.matchCase, 'matchCase'),
        wholeCell: flag(written.wholeCell, 'wholeCell'),
        scope: written.scope === undefined ? undefined : readRanges(written.scope),
        columns: written.columns === undefined ? columns : written.columns,
        rowSequenceVersion: 0,
        start: written.start,
        count: written.count,
    };
}

/** A Replace All as a case writes it: a key left out is off, the file's columns, every one of them
 * Editable, none, or `version` as given. */
export function replaceRequestOf(written: WrittenReplace, columns: readonly string[], version: number): GridReplaceRequest {
    return {
        text: written.text,
        replacement: written.replacement,
        matchCase: flag(written.matchCase, 'matchCase'),
        wholeCell: flag(written.wholeCell, 'wholeCell'),
        scope: written.scope === undefined ? undefined : readRanges(written.scope),
        columns: written.columns === undefined ? columns : written.columns,
        editableColumns: written.editable === undefined ? columns : written.editable,
        // Left out where the case names none, as a request made before ADR-0520 has none.
        ...(written.rowEditable === undefined ? {} : { rowEditableColumns: written.rowEditable }),
        rowSequenceVersion: written.version === undefined ? version : written.version,
    };
}

/** A flag a case may leave out, which is then off. Anything but true or false is a defect in the case,
 * refused as C#'s GetBoolean refuses it, never read as off. */
function flag(value: unknown, key: string): boolean {
    if (value === undefined) return false;
    if (typeof value !== 'boolean') throw new Error(`A case's "${key}" is true or false, not ${JSON.stringify(value)}.`);
    return value;
}

/** What a case takes for a number: the same pattern both runners read. */
export const numberText = /^-?[0-9]+(\.[0-9]+)?$/u;
