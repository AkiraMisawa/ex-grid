// A Consumer's own conventions for a Held Culture (ADR-0511), held to tests/cases/data/culture-conventions.json,
// which xUnit holds the C# side to (CultureConventionsTests): the two platforms write the same name for the
// same conventions, read the same culture from it, and refuse the same ones.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { CultureConventions } from '../src/culture/culture-conventions';
import { localeWith } from '../src/culture/culture-conventions';
import { cultureTable } from '../src/culture/culture-table';
import { heldCulture, heldCultureName, machineLocale } from '../src/culture/held-culture';
import { defined } from '../src/must';

const cases = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../tests/cases/data');

type Members = Readonly<Record<string, unknown>>;

interface CaseFile {
    readonly written: readonly { readonly name: string; readonly culture: string; readonly conventions: CultureConventions;
        readonly is: string; readonly reads?: Readonly<Record<'number' | 'date', Members | undefined>>; }[];
    readonly read: readonly { readonly name: string; readonly locale: string; readonly is: string }[];
    readonly refused: readonly { readonly name: string; readonly culture: string; readonly conventions: CultureConventions; readonly because: string }[];
    readonly refusedNames: readonly { readonly name: string; readonly locale: string; readonly because: string }[];
}

const file = JSON.parse(fs.readFileSync(path.join(cases, 'culture-conventions.json'), 'utf8')) as CaseFile;
const table = JSON.parse(fs.readFileSync(path.join(cases, 'held-cultures.json'), 'utf8')) as
    { readonly cultures: Readonly<Record<string, { readonly number: Members; readonly date: Members }>> };

/** The members only the C# engines read: a name carries them, and no Script Core holds them. */
const carriedOnly = new Set(['firstDayOfWeek', 'calendarWeekRule', 'shortestDays']);

/** What a name's private-use part holds, read here by hand: RFC 4648's base 32, then UTF-8. */
function carriedText(name: string): string {
    const digits = name.slice(name.indexOf('-x-exgrid-') + '-x-exgrid-'.length).replaceAll('-', '');
    const bits = Array.from(digits, digit => 'abcdefghijklmnopqrstuvwxyz234567'.indexOf(digit).toString(2).padStart(5, '0')).join('');
    const bytes = Array.from({ length: Math.floor(bits.length / 8) }, (_, index) => Number.parseInt(bits.slice(index * 8, index * 8 + 8), 2));
    return new TextDecoder().decode(Uint8Array.from(bytes));
}

const swiss = "de-CH-x-exgrid-pmrg45ln-mjsxeir2-pmrgo4tp-ovyceorc-e4rh27i";

describe("a Consumer's own conventions for a Held Culture", () => {
    describe.each(file.written)('$name', ({ culture, conventions, is, reads }) => {
        it('is written as the name the case holds, which names itself', () => {
            expect(localeWith(culture, conventions)).toBe(is);
            expect(heldCultureName(is)).toBe(is);
        });

        it('is read with the given members in place', () => {
            const held = defined(heldCulture(is), is);
            for (const part of ['number', 'date'] as const) {
                const own: Members = { ...held[part] };
                for (const [member, value] of Object.entries(reads?.[part] ?? {})) { // oxlint-disable-line ex-grid/no-stand-in-default -- a case that names no member of a part asks nothing of it
                    if (!carriedOnly.has(member)) expect(own[member], `${part}.${member}`).toEqual(value);
                }
            }
        });
    });

    it.each(file.read)('$name', ({ locale, is }) => {
        expect(heldCultureName(locale)).toBe(is);
        expect(heldCulture(locale)).toBe(heldCulture(is));
    });

    it.each(file.refused)('$name', ({ culture, conventions, because }) => {
        expect(() => localeWith(culture, conventions)).toThrow(RangeError);
        expect(() => localeWith(culture, conventions)).toThrow(because);
    });

    it.each(file.refusedNames)('$name', ({ locale, because }) => {
        for (const read of [heldCulture, heldCultureName, machineLocale]) {
            expect(() => read(locale)).toThrow(RangeError);
            expect(() => read(locale)).toThrow(because);
        }
    });

    it('ADR-0511: an unpaired surrogate in a text is refused', () => {
        expect(() => localeWith('de-CH', { number: { nan: 'n\uD800a' } })).toThrow('number.nan must not hold a control character or an unpaired surrogate');
        expect(localeWith('de-CH', { number: { nan: '\u{1F6AB}' } })).toMatch(/^de-CH-x-exgrid-/u);
    });

    it("ADR-0511: every member the table holds can be given, and the name carries them in the table's order", () => {
        const { era: _era, useGenitive: _useGenitive, ...date } = defined(table.cultures['en-US'], 'en-US').date;
        const all = { number: defined(table.cultures['en-US'], 'en-US').number, date };
        const name = localeWith('de-CH', all);
        expect(carriedText(name)).toBe(JSON.stringify(all));
        // de-CH with every one of en-US's conventions is read as en-US, but for the era's name, which is its own.
        const read = defined(heldCulture(name), name);
        const english = defined(cultureTable['en-US'], 'en-US');
        expect(read.number).toEqual(english.number);
        expect(read.date).toEqual({ ...english.date, era: defined(cultureTable['de-CH'], 'de-CH').date.era });
    });

    it("ADR-0511: what is not given is the table's, and what is read does not change", () => {
        const held = defined(heldCulture(swiss), swiss);
        const own = defined(cultureTable['de-CH'], 'de-CH');
        expect(held.number).toEqual({ ...own.number, group: "'" });
        expect(held.date).toEqual(own.date);
        expect(Object.isFrozen(held) && Object.isFrozen(held.number) && Object.isFrozen(held.date)).toBe(true);
        expect(heldCulture(swiss)).toBe(held);
        // The table's own entry is untouched.
        expect(heldCulture('de-CH')?.number.group).toBe('’');
    });

    it("ADR-0511: the machine is asked by the Held Culture's own name", () => {
        expect(machineLocale(swiss)).toBe('de-CH');
        expect(machineLocale(swiss.toUpperCase())).toBe('de-CH');
        expect(machineLocale('de-CH')).toBe('de-CH');
        expect(machineLocale('is-IS')).toBe('is-IS');
        expect(machineLocale('invariant')).toBe('invariant');
    });

    it("ADR-0510: a tag with another private-use part is still no Held Culture's name", () => {
        expect(heldCulture('de-CH-x-acme')).toBeUndefined();
        expect(heldCultureName('de-CH-x-acme')).toBeUndefined();
    });
});
