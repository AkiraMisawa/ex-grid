// A Consumer's own conventions for a Held Culture (ADR-0511): data in the Culture Table's shape, holding only
// the members to change, carried in the culture's name. `localeWith` writes the name, a BCP 47 tag whose
// private-use part is the conventions, and `heldCulture` reads it, so every Script Core that reads a Held
// Culture from the table reads the Consumer's conventions with it. The C# side writes and reads the same
// name (`HeldCultures.With`, `NameOf`, `Named`); tests/cases/data/culture-conventions.json holds the two to
// each other.

import { unreachable } from '../must';
import { cultureTable } from './culture-table';
import type { HeldCultureConventions, HeldDateConventions, HeldNumberConventions } from './held-culture';

/** The members of a Held Culture's number conventions a Consumer changes: any of the Culture Table's, under
 * its names. */
export type NumberConventions = Partial<HeldNumberConventions>;

/** The members of a Held Culture's date conventions a Consumer changes: any of the Culture Table's but the
 * era's name and `useGenitive`, which follows from the month names, and three the C# engines read and no
 * Script Core does, which a locale carries to them. */
export interface DateConventions extends Partial<Omit<HeldDateConventions, 'era' | 'useGenitive'>> {
    /** The first day of the week, 0 for Sunday to 6 for Saturday: .NET's `DayOfWeek`. */
    readonly firstDayOfWeek?: number;
    /** How the first week of a year is found: .NET's `CalendarWeekRule`, 0 to 2. */
    readonly calendarWeekRule?: number;
    /** Each day's shortest name, Sunday first. */
    readonly shortestDays?: readonly string[];
}

/** A Consumer's own conventions for a Held Culture (ADR-0511): the Culture Table's two parts, holding only
 * the members to change. */
export interface CultureConventions {
    /** How it writes a number, a currency amount and a percentage. */
    readonly number?: NumberConventions;
    /** How it writes a date and a time. */
    readonly date?: DateConventions;
}

/** What a member holds, and so what is refused in it (ADR-0511 section 3). */
type Rule =
    /** A text that is not empty. */
    | { readonly kind: 'text' }
    /** A text that may be empty. */
    | { readonly kind: 'open' }
    /** A decimal separator or a sign: not empty, and no digit. */
    | { readonly kind: 'mark' }
    /** A group separator: no digit, and it may be empty. */
    | { readonly kind: 'group' }
    /** A whole number from 0 to `max`. */
    | { readonly kind: 'whole'; readonly max: number }
    /** The sizes of a number's groups. */
    | { readonly kind: 'sizes' }
    /** A list of `count` names, none empty. */
    | { readonly kind: 'names'; readonly count: number }
    /** The short date pattern, which names a year, a month and a day. */
    | { readonly kind: 'shortDate' };

const filled: Rule = { kind: 'text' };
const mark: Rule = { kind: 'mark' };
const group: Rule = { kind: 'group' };
const sizes: Rule = { kind: 'sizes' };
const places: Rule = { kind: 'whole', max: 99 };
const days: Rule = { kind: 'names', count: 7 };
const months: Rule = { kind: 'names', count: 12 };

/** A culture's conventions as the name carries them: each part's members in this order, which is the Culture
 * Table's. `HeldCultures` in C# holds the same list. */
const parts: readonly (readonly [part: 'number' | 'date', members: readonly (readonly [name: string, rule: Rule])[]])[] = [
    ['number', [
        ['decimal', mark], ['group', group], ['groupSizes', sizes], ['digits', places],
        ['negativePattern', { kind: 'whole', max: 4 }], ['negativeSign', mark], ['positiveSign', mark],
        ['currencyDecimal', mark], ['currencyGroup', group], ['currencyGroupSizes', sizes], ['currencyDigits', places],
        ['currencySymbol', { kind: 'open' }], ['currencyPositivePattern', { kind: 'whole', max: 3 }],
        ['currencyNegativePattern', { kind: 'whole', max: 16 }],
        ['percentDecimal', mark], ['percentGroup', group], ['percentGroupSizes', sizes], ['percentDigits', places],
        ['percentSymbol', filled], ['perMilleSymbol', filled], ['percentPositivePattern', { kind: 'whole', max: 3 }],
        ['percentNegativePattern', { kind: 'whole', max: 11 }],
        ['nan', filled], ['positiveInfinity', filled], ['negativeInfinity', filled],
    ]],
    ['date', [
        ['shortDate', { kind: 'shortDate' }], ['longDate', filled], ['shortTime', filled], ['longTime', filled],
        ['fullDateTime', filled], ['monthDay', filled], ['yearMonth', filled], ['am', filled], ['pm', filled],
        ['dateSeparator', filled], ['timeSeparator', filled],
        ['firstDayOfWeek', { kind: 'whole', max: 6 }], ['calendarWeekRule', { kind: 'whole', max: 2 }],
        ['days', days], ['abbreviatedDays', days], ['shortestDays', days],
        ['months', months], ['abbreviatedMonths', months], ['genitiveMonths', months], ['abbreviatedGenitiveMonths', months],
    ]],
];

/** The decimal separators and the group separator each must differ from, once the conventions are applied. */
const separatorPairs = [['decimal', 'group'], ['currencyDecimal', 'currencyGroup'], ['percentDecimal', 'percentGroup']] as const;

/** A member's value once checked: what the name carries. */
type Value = string | number | readonly string[] | readonly number[];

/** Conventions once checked: each part's given members, in the name's order. */
type Checked = ReadonlyMap<'number' | 'date', ReadonlyMap<string, Value>>;

/** What marks the part of a name that carries conventions: BCP 47's private use, then whose it is. */
const marker = '-x-exgrid-';

/** The locale that names .NET's InvariantCulture to a Script Core. */
const invariantName = 'invariant';

function refused(what: string): RangeError {
    return new RangeError(`A culture's conventions are refused: ${what} (ADR-0511).`);
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// eslint-disable-next-line no-control-regex -- a control character is what the check refuses
const unwritable = /[\u0000-\u001F]|\p{Surrogate}/u;

function checkedText(path: string, value: unknown, rule: 'text' | 'open' | 'mark' | 'group' | 'shortDate'): string {
    if (typeof value !== 'string') throw refused(`${path} must be text`);
    if (value === '' && rule !== 'open' && rule !== 'group') throw refused(`${path} must not be empty`);
    if (unwritable.test(value)) throw refused(`${path} must not hold a control character or an unpaired surrogate`);
    if ((rule === 'mark' || rule === 'group') && /[0-9]/u.test(value)) throw refused(`${path} must not hold a digit`);
    if (rule === 'shortDate') {
        // A quoted run is written as it stands, and names nothing.
        const pattern = value.replaceAll(/'[^']*'/gu, '');
        if (!pattern.includes('y') || !pattern.includes('M') || !pattern.includes('d'))
            throw refused(`${path} must name a year (y), a month (M) and a day (d)`);
    }
    return value;
}

function isWhole(value: unknown, max: number): value is number {
    return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max;
}

function checkedValue(path: string, value: unknown, rule: Rule): Value {
    switch (rule.kind) {
        case 'text': case 'open': case 'mark': case 'group': case 'shortDate':
            return checkedText(path, value, rule.kind);
        case 'whole':
            if (!isWhole(value, rule.max)) throw refused(`${path} must be a whole number from 0 to ${rule.max}`);
            return value;
        case 'sizes': {
            const valid = Array.isArray(value) && value.length > 0
                && value.every((size, index) => isWhole(size, 9) && (size > 0 || index === value.length - 1));
            if (!valid) throw refused(`${path} must be a list of group sizes, each from 1 to 9, where only the last may be 0`);
            return Object.freeze([...(value as readonly number[])]);
        }
        case 'names': {
            if (!Array.isArray(value) || value.length !== rule.count) throw refused(`${path} must be a list of ${rule.count} names`);
            return Object.freeze(value.map((name: unknown, index) => checkedText(`${path}[${index}]`, name, 'text')));
        }
        default:
            return unreachable(rule);
    }
}

/** The conventions, each member checked on its own; a member or a part the table does not have is refused. */
function checked(conventions: unknown): Checked {
    if (!isRecord(conventions)) throw refused('they must be an object with a number part, a date part or both');
    const names = new Set(parts.map(([part]) => part as string));
    for (const part of Object.keys(conventions)) {
        if (!names.has(part)) throw refused(`${part} is not a part of a culture's conventions`);
    }
    const all = new Map<'number' | 'date', ReadonlyMap<string, Value>>();
    for (const [part, members] of parts) {
        const given = conventions[part];
        if (given === undefined) continue;
        if (!isRecord(given)) throw refused(`${part} must be an object of the members to change`);
        const rules = new Map(members);
        for (const member of Object.keys(given)) {
            if (!rules.has(member)) throw refused(`${part}.${member} is not a member of a culture's conventions`);
        }
        const values = new Map<string, Value>();
        for (const [member, rule] of members) {
            const value = given[member];
            if (value !== undefined) values.set(member, checkedValue(`${part}.${member}`, value, rule));
        }
        if (values.size > 0) all.set(part, values);
    }
    return all;
}

/** The second set of conventions over the first: a member the second gives is the second's. */
function over(first: Checked, second: Checked): Checked {
    const all = new Map<'number' | 'date', ReadonlyMap<string, Value>>();
    for (const [part, members] of parts) {
        const [under, above] = [first.get(part), second.get(part)];
        const values = new Map<string, Value>();
        for (const [member] of members) {
            const value = above?.get(member) ?? under?.get(member);
            if (value !== undefined) values.set(member, value);
        }
        if (values.size > 0) all.set(part, values);
    }
    return all;
}

/** The conventions as the name carries them: JSON with the parts and members in the table's order and no
 * space. A text holds no control character, so `JSON.stringify` escapes only `"` and `\` in it. */
function json(conventions: Checked): string {
    const written = parts.flatMap(([part, members]) => {
        const values = conventions.get(part);
        if (values === undefined) return [];
        const pairs = members.flatMap(([member]) => {
            const value = values.get(member);
            return value === undefined ? [] : [`${JSON.stringify(member)}:${JSON.stringify(value)}`];
        });
        return [`${JSON.stringify(part)}:{${pairs.join(',')}}`];
    });
    return `{${written.join(',')}}`;
}

const alphabet = 'abcdefghijklmnopqrstuvwxyz234567';

/** RFC 4648's base 32 of `bytes`, in lower case and without padding. */
function base32(bytes: Uint8Array): string {
    let [bits, held, text] = [0, 0, ''];
    for (const byte of bytes) {
        held = (held << 8) | byte;
        bits += 8;
        while (bits >= 5) {
            bits -= 5;
            text += alphabet.charAt((held >>> bits) & 31);
        }
        held &= (1 << bits) - 1;
    }
    if (bits > 0) text += alphabet.charAt((held << (5 - bits)) & 31);
    return text;
}

/** The bytes a base 32 text stands for, or `undefined` where it is not one `base32` writes. */
function bytesOf(text: string): Uint8Array | undefined {
    const bytes: number[] = [];
    let [bits, held] = [0, 0];
    for (const character of text) {
        const digit = alphabet.indexOf(character);
        if (digit < 0) return undefined;
        held = (held << 5) | digit;
        bits += 5;
        if (bits >= 8) {
            bits -= 8;
            bytes.push((held >>> bits) & 255);
            held &= (1 << bits) - 1;
        }
    }
    // What is left is the padding of the last digit: under a digit's worth of bits, all zero.
    return bits >= 5 || held !== 0 ? undefined : Uint8Array.from(bytes);
}

/** The name of a Held Culture with conventions: its own name, the marker, and the conventions in subtags of
 * eight characters, as BCP 47 allows a private-use subtag. */
function nameOf(base: string, conventions: Checked): string {
    // Conventions that change nothing are the culture's own name.
    if (conventions.size === 0) return base;
    const subtags = base32(new TextEncoder().encode(json(conventions))).match(/.{1,8}/gu);
    if (subtags === null) throw new Error('Internal: conventions were written as no text.');
    return `${base}${marker}${subtags.join('-')}`;
}

/** The Held Culture a name with conventions is of, and the conventions it carries. */
interface Carried {
    /** The Held Culture's name, as the Culture Table spells it. */
    readonly base: string;
    /** The whole name, as `localeWith` writes it. */
    readonly name: string;
    readonly conventions: Checked;
    /** The Held Culture's conventions with the carried ones applied. */
    readonly held: HeldCultureConventions;
}

let lowerNames: ReadonlyMap<string, string> | undefined;

/** The name the Culture Table holds a Held Culture under, by the name in lower case. */
export function tableNames(): ReadonlyMap<string, string> {
    lowerNames ??= new Map(Object.keys(cultureTable).map(name => [name.toLowerCase(), name]));
    return lowerNames;
}

/** The Held Culture named `locale`, which is not the invariant culture; any other is refused by name. */
function baseOf(locale: string): string {
    const base = tableNames().get(locale.toLowerCase());
    if (base === undefined || base === invariantName)
        throw refused(`'${locale}' is not a Held Culture, and only a Held Culture takes conventions of its own`);
    return base;
}

const sameList = (first: readonly unknown[], second: readonly unknown[]): boolean =>
    first.length === second.length && first.every((value, index) => value === second[index]);

/** `base`'s conventions with the given ones applied, checked as a whole (ADR-0511 sections 1 and 3). */
function applied(base: string, conventions: Checked): HeldCultureConventions {
    const table = cultureTable[base];
    if (table === undefined) throw new Error(`Internal: the Culture Table holds no '${base}'.`);
    const numbers = conventions.get('number');
    const number: HeldNumberConventions = numbers === undefined ? table.number : { ...table.number, ...Object.fromEntries(numbers) };
    for (const [decimal, groupOf] of separatorPairs) {
        if (number[groupOf] !== '' && number[decimal] === number[groupOf])
            throw refused(`number.${decimal} and number.${groupOf} must differ, and both are '${number[decimal]}'`);
    }
    const dates = conventions.get('date');
    const given = dates === undefined ? [] : [...dates];
    const gives = (member: string): boolean => given.some(([name]) => name === member);
    // The three members no Script Core reads are carried by the name and are not part of what is read.
    const taken = given.filter(([member]) => member !== 'firstDayOfWeek' && member !== 'calendarWeekRule' && member !== 'shortestDays');
    const date: HeldDateConventions = { ...table.date, ...Object.fromEntries(taken) };
    // A month's name beside a day follows its name where the culture has no genitive form of its own.
    const genitive = (names: 'months' | 'abbreviatedMonths', beside: 'genitiveMonths' | 'abbreviatedGenitiveMonths'): readonly string[] =>
        gives(names) && !gives(beside) && sameList(table.date[names], table.date[beside]) ? date[names] : date[beside];
    const genitiveMonths = genitive('months', 'genitiveMonths');
    const abbreviatedGenitiveMonths = genitive('abbreviatedMonths', 'abbreviatedGenitiveMonths');
    return Object.freeze({
        number: Object.freeze(number),
        date: Object.freeze({
            ...date,
            genitiveMonths,
            abbreviatedGenitiveMonths,
            // As .NET derives it: whether either list of genitive names differs from its own.
            useGenitive: !sameList(date.months, genitiveMonths) || !sameList(date.abbreviatedMonths, abbreviatedGenitiveMonths),
        }),
    });
}

const read = new Map<string, Carried>();

/** Whether `locale` says it carries conventions; whether it holds valid ones is `carried`'s to say. */
export function saysConventions(locale: string): boolean {
    return locale.toLowerCase().includes(marker);
}

/**
 * What a name with conventions carries. A name that is not the one `localeWith` writes for what it holds is
 * refused with a `RangeError`: there is one name for each value, so two names never mean the same culture.
 */
export function carried(locale: string): Carried {
    const known = read.get(locale);
    if (known !== undefined) return known;
    const lower = locale.toLowerCase();
    const at = lower.indexOf(marker);
    const malformed = (): RangeError => refused(`'${locale}' is not a culture's name as localeWith writes it`);
    if (at < 0) throw malformed();
    const base = baseOf(locale.slice(0, at));
    const subtags = lower.slice(at + marker.length).split('-');
    if (subtags.some((subtag, index) => subtag.length === 0 || subtag.length > 8 || (subtag.length < 8 && index < subtags.length - 1)))
        throw malformed();
    const bytes = bytesOf(subtags.join(''));
    if (bytes === undefined) throw malformed();
    let parsed: unknown;
    try {
        parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    } catch {
        throw malformed();
    }
    const conventions = checked(parsed);
    const name = nameOf(base, conventions);
    if (name.toLowerCase() !== lower) throw malformed();
    // One reading for each name, however the name was spelled.
    let found = read.get(name);
    if (found === undefined) {
        found = Object.freeze({ base, name, conventions, held: applied(base, conventions) });
        read.set(name, found);
    }
    read.set(locale, found);
    return found;
}

/**
 * A Held Culture with a Consumer's own conventions (ADR-0511): the locale to pass wherever one is taken. It
 * is the culture's name with a BCP 47 private-use part that carries `conventions`, which hold only the
 * members to change, under the Culture Table's names; every Script Core reads them through `heldCulture`.
 * The C# side writes the same name (`HeldCultures.NameOf`) and reads it (`HeldCultures.Named`).
 *
 * `locale` is a Held Culture's name, or one this function answered, whose conventions are kept where
 * `conventions` gives no other. Refused with a `RangeError` naming the member: a culture the table does not
 * hold and the invariant culture; a member the table does not have or a value of the wrong kind; a
 * separator or a sign that holds a digit, and a decimal separator equal to its group separator; a short
 * date pattern that names no year, month or day. Conventions with no member answer the culture's own name.
 *
 * The name is long and is not for showing. Hand `Intl` `machineLocale(locale)` instead, and .NET
 * `HeldCultures.Named(name)`: both would read the name as the culture's own, without the conventions.
 */
export function localeWith(locale: string, conventions: CultureConventions): string {
    const under = saysConventions(locale) ? carried(locale) : undefined;
    const base = under?.base ?? baseOf(locale);
    const all = under === undefined ? checked(conventions) : over(under.conventions, checked(conventions));
    const name = nameOf(base, all);
    if (name === base) return base;
    if (!read.has(name)) read.set(name, Object.freeze({ base, name, conventions: all, held: applied(base, all) }));
    return name;
}
