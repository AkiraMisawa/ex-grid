// A culture with a Consumer's own conventions, as the pivot engine reads one (ADR-0511): its conventions are
// @ex-grid/data's reading of the name, and the order of text is still the machine's for the Held Culture's own
// name. What a report then shows is a shared case of tests/cases/pivot/aggregation.json.
import { localeWith } from '@ex-grid/data';
import { describe, expect, it } from 'vitest';
import { cultureOf } from '../src/culture/culture-data';
import { compareInCulture } from '../src/text/collation';

const swiss = localeWith('de-CH', { number: { group: "'" } });

describe("a culture with a Consumer's own conventions", () => {
    it('ADR-0511: the engine formats in it, under the whole name, so it is never one key with the plain culture', () => {
        const culture = cultureOf(swiss);
        expect(culture.name).toBe(swiss);
        expect(culture.data.number.group).toBe("'");
        expect(cultureOf(swiss.toUpperCase()).name).toBe(swiss);
        expect(cultureOf('de-CH').name).toBe('de-CH');
    });

    it("ADR-0511: text is ordered as the Held Culture's own name orders it", () => {
        const words = ['Zürich', 'zug', 'Äpfel', 'apfel', 'Öl', 'Ost'];
        const ordered = (culture: string): readonly string[] => words.toSorted((a, b) => compareInCulture(culture, a, b));
        expect(ordered(swiss)).toEqual(ordered('de-CH'));
        expect(ordered(localeWith('sv-SE', { number: { group: '.' } }))).toEqual(ordered('sv-SE'));
        // Swedish puts Ä and Ö after Z, German does not: the two orders are the machine's for each name.
        expect(ordered('sv-SE')).not.toEqual(ordered('de-CH'));
    });

    it('ADR-0511: a name that says it carries conventions and holds none is refused, never formatted as the plain culture', () => {
        expect(() => cultureOf('de-CH-x-exgrid-abcdefgh')).toThrow(RangeError);
    });
});
