// What a report's write is asked and answers (ADR-0640), as ExPivot.Xlsx's PivotXlsxOptions, PivotXlsxResult and
// PivotXlsxException hold them.

import type { PivotReportRefusal, PivotReportSettings } from '@ex-grid/pivot-engine';

/** How a report is written. A key left out takes the default its comment names. */
export interface PivotXlsxOptions {
    /** The report's display settings: its locale, its words and its Order Key policies, as the application gives them to
     * its component. The label geometry and the Change Highlight's duration are not used. None when left out. */
    readonly settings?: PivotReportSettings;
    /** The worksheet's name, as Excel names a sheet: 1 to 31 characters, none of `[ ] : * ? / \`. `Pivot Report` when left
     * out. */
    readonly sheetName?: string;
    /** The cap on the answer's leaves, as a report's request carries it (ADR-0066); the source's default when left out. */
    readonly maxLeaves?: number;
    /** Cancels the write; it then rejects with the signal's reason, and nothing is written. */
    readonly signal?: AbortSignal;
}

/** A Value Field whose number format Excel has no format code for (ADR-0640 section 5): its cells are written as numbers
 * in General. */
export interface PivotXlsxNotCarried {
    /** The Value Field, by its place in the layout's Values. */
    readonly valueField: number;
    /** Its caption in the report. */
    readonly caption: string;
    /** The .NET format string that was not carried. */
    readonly format: string;
}

/** A report written. */
export interface PivotXlsxResult {
    /** The `.xlsx` file. */
    readonly file: Blob;
    /** The Source Version the report was computed from. */
    readonly sourceVersion: string;
    /** The report's rows, its filter and header rows not counted. */
    readonly rowCount: number;
    /** The sheet's columns: the label columns and the value columns. */
    readonly columnCount: number;
    /** The Value Fields whose number format was not carried; empty when every one was. */
    readonly notCarried: readonly PivotXlsxNotCarried[];
}

/** Why a report was not written, and nothing was (ADR-0640 section 6). */
export type PivotXlsxRefusal =
    /** The report source refused the report, or a report filter's Items, or left rows unanswered: its caps, an Order Key
     * that failed, a server that did not answer. `sourceRefusal` holds its own refusal where it gave one. */
    | 'source'
    /** The report has more rows than a worksheet's 1,048,576, its filter and header rows counted. */
    | 'tooManyRows'
    /** The report has more columns than a worksheet's 16,384, its label columns counted. */
    | 'tooManyColumns'
    /** A label, a header or a caption is longer than the 32,767 characters a cell of Excel holds, or holds half of a
     * surrogate pair, which a file cannot carry. */
    | 'text';

/** A report not written, refused by name (ADR-0640 section 6). Nothing was written. */
export class PivotXlsxError extends Error {
    /** Why. */
    readonly reason: PivotXlsxRefusal;
    /** The report source's own refusal, when it refused. */
    readonly sourceRefusal?: PivotReportRefusal;

    /** A refusal for `reason`, saying `message`, with the report source's own refusal where it gave one. */
    constructor(reason: PivotXlsxRefusal, message: string, sourceRefusal?: PivotReportRefusal) {
        super(message);
        this.name = 'PivotXlsxError';
        this.reason = reason;
        if (sourceRefusal !== undefined) this.sourceRefusal = sourceRefusal;
    }
}
