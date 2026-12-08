// Holds the Script Cores' copy of the Culture Table to tests/cases/data/held-cultures.json (ADR-0510), which xUnit
// holds the C# engines' copy to (HeldCultureTests): the two platforms read a Held Culture from the same
// conventions, whatever ICU either runs on.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { cultureTable } from '../src/culture/culture-table';
import { heldCulture, heldCultureName, heldCultureNames, shortDateOrder } from '../src/culture/held-culture';
import { defined } from '../src/must';

const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../tests/cases/data/held-cultures.json');

interface HeldEntry {
    readonly number: Readonly<Record<string, unknown>>;
    readonly date: Readonly<Record<string, unknown>>;
}

const table = JSON.parse(fs.readFileSync(file, 'utf8')) as { readonly cultures: Readonly<Record<string, HeldEntry>> };

const order = (name: string): unknown => shortDateOrder(defined(heldCulture(name), name).date);

describe('the Culture Table', () => {
    it('ADR-0510: the Script Cores hold the cultures the table names, and no other', () => {
        expect(Object.keys(cultureTable).toSorted()).toEqual(Object.keys(table.cultures).toSorted());
    });

    it("ADR-0510: every member the Script Cores hold of a culture is the table's", () => {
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

    it('ADR-0510: a Held Culture is read by its name, whatever its case, and no other tag is held', () => {
        expect(heldCultureName('de-ch')).toBe('de-CH');
        expect(heldCulture('DE-CH')).toBe(cultureTable['de-CH']);
        expect(heldCulture('invariant')).toBe(cultureTable['invariant']);
        // th-TH's calendar is not the Gregorian, and a tag with an extension is not a culture's name.
        expect(heldCulture('th-TH')).toBeUndefined();
        expect(heldCulture('de-CH-u-nu-latn')).toBeUndefined();
        expect(heldCulture('')).toBeUndefined();
    });

    it('ADR-0510: the Held Cultures are the table\'s but the invariant culture', () => {
        expect(heldCultureNames()).toHaveLength(78);
        expect(heldCultureNames()).not.toContain('invariant');
        expect(heldCultureNames()).toContain('az-Latn-AZ');
    });

    it('ADR-0510: the order of a short date is read from its pattern', () => {
        expect(order('en-US')).toEqual({ yearFirst: false, dayFirst: false });
        expect(order('en-GB')).toEqual({ yearFirst: false, dayFirst: true });
        expect(order('ja-JP')).toEqual({ yearFirst: true, dayFirst: false });
        expect(order('hu-HU')).toEqual({ yearFirst: true, dayFirst: false });
    });
});
