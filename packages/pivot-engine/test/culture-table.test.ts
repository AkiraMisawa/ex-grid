// Holds the engine's copy of the Culture Table to tests/cases/data/held-cultures.json (ADR-0510), which xUnit
// holds the C# engines' copy to (HeldCultureTests): the two engines format a Held Culture from the same
// conventions, whatever ICU either runs on.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { cultureTable } from '../src/culture/culture-table';

const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../tests/cases/data/held-cultures.json');

interface HeldEntry {
    readonly number: Readonly<Record<string, unknown>>;
    readonly date: Readonly<Record<string, unknown>>;
}

const table = JSON.parse(fs.readFileSync(file, 'utf8')) as { readonly cultures: Readonly<Record<string, HeldEntry>> };

describe('the Culture Table', () => {
    it('ADR-0510: the engine holds the cultures the table names, and no other', () => {
        expect(Object.keys(cultureTable).toSorted()).toEqual(Object.keys(table.cultures).toSorted());
    });

    it("ADR-0510: every member the engine holds of a culture is the table's", () => {
        const differing: string[] = [];
        for (const [name, held] of Object.entries(table.cultures)) {
            const own = cultureTable[name];
            if (own === undefined) continue; // The test above names it.
            for (const [part, members] of [['number', own.number], ['date', own.date]] as const) {
                for (const [member, value] of Object.entries(members)) {
                    const expected = held[part][member];
                    if (JSON.stringify(value) !== JSON.stringify(expected))
                        differing.push(`${name}: ${part}.${member} is ${JSON.stringify(value)} where the table holds ${JSON.stringify(expected)}`);
                }
            }
        }
        expect(differing).toEqual([]);
    });
});
