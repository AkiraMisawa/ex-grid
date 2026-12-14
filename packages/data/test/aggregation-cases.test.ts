// Runs the shared Aggregation cases of tests/cases/data/aggregation.json (ADR-0060, ADR-0130, DA-18), which xUnit
// runs against ExGrid.Data's AggregateAccumulator as well: each case's values are folded into @ex-grid/data's
// accumulator, and what every one of the eleven Aggregations answers is held to the answer ExGrid.Data wrote.
// tests/cases/README.md says what a file holds.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { AggregateAccumulator, aggregations, decimalFromText, decimalText, type AggregateResult } from '../src/index';
import { isObject, key, list, text, type Json, type JsonObject } from './case-json';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../tests/cases/data');

/** The cases of the file, each with its values and its answers. */
const aggregationCases: readonly JsonObject[] = list(key(JSON.parse(fs.readFileSync(path.join(root, 'aggregation.json'), 'utf8')) as Json, 'cases'))
    .map(entry => {
        if (!isObject(entry)) throw new Error('A case is an object.');
        return entry;
    });

/** Folds a case's value in: `{"exact": "1.5"}`, `{"double": 0.1}` or `{"double": "Infinity"}`, `"other"`, `"error"`. */
function fold(accumulator: AggregateAccumulator, value: Json): void {
    if (value === 'other') accumulator.addOther();
    else if (value === 'error') accumulator.addError();
    else if (isObject(value) && value['exact'] !== undefined) accumulator.addExact(decimalFromText(text(value['exact'])));
    else {
        const number = key(value, 'double');
        accumulator.addDouble(typeof number === 'string' ? Number(number) : number as number);
    }
}

/** An answer as a case writes it. */
function written(result: AggregateResult): Json {
    switch (result.kind) {
        case 'empty': return 'empty';
        case 'error': return { error: result.error };
        case 'number': return result.exact === undefined ? { double: result.number } : { exact: decimalText(result.exact) };
        default: throw new Error(`Internal: ${JSON.stringify(result satisfies never)} is no answer.`);
    }
}

describe('tests/cases/data/aggregation.json', () => {
    it('ADR-0060 / DA-18: the cases name every one of the eleven Aggregations', () => {
        for (const entry of aggregationCases) expect(Object.keys(key(entry, 'is') as JsonObject).toSorted()).toEqual([...aggregations].toSorted());
    });

    for (const entry of aggregationCases) {
        it(text(key(entry, 'name')), () => {
            const accumulator = new AggregateAccumulator();
            for (const value of list(key(entry, 'values'))) fold(accumulator, value);
            const answers = Object.fromEntries(aggregations.map(aggregation => [aggregation, written(accumulator.read(aggregation))]));
            expect(answers).toEqual(key(entry, 'is'));
        });
    }
});
