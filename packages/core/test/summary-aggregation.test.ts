// Layer 1, DA-18: the Selection Summary answers through @ex-grid/data's one definition of the Aggregations. The
// shared Aggregation cases (tests/cases/data/aggregation.json, kind "aggregation"), which ExGrid.Data's and
// @ex-grid/data's accumulators answer, are folded into the Summary's accumulator too, and each of its six figures
// is the Aggregation of the same name, but for the status bar's own rule (ADR-0130): a figure that reads numbers
// shows nothing where no cell holds one. ExPivot's runner holds its columns to the same cases
// (packages/pivot-engine/test/aggregation-cases.test.ts).
import { decimalFromText, decimalText } from '@ex-grid/data';
import { describe, expect, it } from 'vitest';
import { isCountFigure, summaryFigureOrder, SummaryAccumulator, type AggregateResult, type SummaryFigure } from '../src/summary/summary-accumulator';
import { caseFiles } from './cases';

type Value = 'other' | 'error' | { readonly exact: string } | { readonly double: number | string };
type Answer = 'empty' | { readonly error: string } | { readonly exact: string } | { readonly double: number };

interface AggregationCase {
    readonly values: readonly Value[];
    readonly is: Readonly<Record<string, Answer>>;
}

const aggregationOf: Readonly<Record<SummaryFigure, string>> = {
    average: 'average', count: 'count', numericalCount: 'countNumbers', min: 'min', max: 'max', sum: 'sum',
};

function written(result: AggregateResult): Answer {
    if (result.kind === 'empty') return 'empty';
    if (result.kind === 'error') return { error: result.error };
    return result.exact === undefined ? { double: result.number } : { exact: decimalText(result.exact) };
}

for (const file of caseFiles<AggregationCase>('data', 'aggregation')) {
    describe(`data/${file.file}, through the Selection Summary`, () => {
        for (const c of file.cases) {
            it(`${c.name} (the Summary's figures)`, () => {
                const summary = new SummaryAccumulator();
                for (const value of c.values) {
                    if (value === 'other') summary.addOther();
                    else if (value === 'error') summary.addError();
                    else if ('exact' in value) summary.addExact(decimalFromText(value.exact));
                    else summary.addDouble(Number(value.double));
                }
                const numbers = c.values.filter(value => typeof value === 'object').length;
                for (const figure of summaryFigureOrder) {
                    const expected = !isCountFigure(figure) && numbers === 0 ? 'empty' : c.is[aggregationOf[figure]];
                    expect(written(summary.read(figure)), figure).toEqual(expected);
                }
            });
        }
    });
}
