// The family's Culture Table as the Script Cores read it (ADR-0510): for each Held Culture, the number and
// date conventions .NET's NumberFormatInfo and DateTimeFormatInfo held on one named ICU. Every Script Core
// that writes or reads a number or a date in a Held Culture takes its conventions from here and never from
// `Intl`, whose data is the browser's ICU and changes when that does. The C# engines read their own copy of
// the same table (`HeldCultures.Of`); both copies are held to tests/cases/data/held-cultures.json.

import { cultureTable } from './culture-table';

/** How a Held Culture writes a number, a currency amount and a percentage: `NumberFormatInfo`'s members. A
 * pattern is .NET's number for it. */
export interface HeldNumberConventions {
    /** The decimal separator. */
    readonly decimal: string;
    /** The group separator. */
    readonly group: string;
    /** The sizes of the groups, the rightmost first, the last repeating. */
    readonly groupSizes: readonly number[];
    /** The decimal places `N` writes. */
    readonly digits: number;
    /** `NumberNegativePattern`. */
    readonly negativePattern: number;
    /** The negative sign. */
    readonly negativeSign: string;
    /** The positive sign. */
    readonly positiveSign: string;
    /** A currency amount's decimal separator. */
    readonly currencyDecimal: string;
    /** A currency amount's group separator. */
    readonly currencyGroup: string;
    /** The sizes of a currency amount's groups. */
    readonly currencyGroupSizes: readonly number[];
    /** The decimal places `C` writes. */
    readonly currencyDigits: number;
    /** The currency's symbol. */
    readonly currencySymbol: string;
    /** `CurrencyPositivePattern`. */
    readonly currencyPositivePattern: number;
    /** `CurrencyNegativePattern`. */
    readonly currencyNegativePattern: number;
    /** A percentage's decimal separator. */
    readonly percentDecimal: string;
    /** A percentage's group separator. */
    readonly percentGroup: string;
    /** The sizes of a percentage's groups. */
    readonly percentGroupSizes: readonly number[];
    /** The decimal places `P` writes. */
    readonly percentDigits: number;
    /** The percent sign. */
    readonly percentSymbol: string;
    /** The per mille sign. */
    readonly perMilleSymbol: string;
    /** `PercentPositivePattern`. */
    readonly percentPositivePattern: number;
    /** `PercentNegativePattern`. */
    readonly percentNegativePattern: number;
    /** The text of a number that is not one. */
    readonly nan: string;
    /** The text of positive infinity. */
    readonly positiveInfinity: string;
    /** The text of negative infinity. */
    readonly negativeInfinity: string;
}

/** How a Held Culture writes a date and a time in the Gregorian calendar: `DateTimeFormatInfo`'s members. A
 * pattern is a .NET custom date and time format. */
export interface HeldDateConventions {
    /** The short date pattern, `d`. */
    readonly shortDate: string;
    /** The long date pattern, `D`. */
    readonly longDate: string;
    /** The short time pattern, `t`. */
    readonly shortTime: string;
    /** The long time pattern, `T`. */
    readonly longTime: string;
    /** The full date and time pattern, `F`. */
    readonly fullDateTime: string;
    /** The month and day pattern, `M`. */
    readonly monthDay: string;
    /** The year and month pattern, `Y`. */
    readonly yearMonth: string;
    /** The designator of the hours before noon. */
    readonly am: string;
    /** The designator of the hours after noon. */
    readonly pm: string;
    /** What `/` stands for in a pattern. */
    readonly dateSeparator: string;
    /** What `:` stands for in a pattern. */
    readonly timeSeparator: string;
    /** The name of the current era. */
    readonly era: string;
    /** Whether a month's genitive names differ from its own, so `MMMM` beside a day takes them. */
    readonly useGenitive: boolean;
    /** Each day's name, Sunday first. */
    readonly days: readonly string[];
    /** Each day's abbreviated name, Sunday first. */
    readonly abbreviatedDays: readonly string[];
    /** Each month's name, January first. */
    readonly months: readonly string[];
    /** Each month's abbreviated name. */
    readonly abbreviatedMonths: readonly string[];
    /** Each month's name beside a day. */
    readonly genitiveMonths: readonly string[];
    /** Each month's abbreviated name beside a day. */
    readonly abbreviatedGenitiveMonths: readonly string[];
}

/** One Held Culture's conventions, as the Culture Table holds them (ADR-0510). */
export interface HeldCultureConventions {
    /** How it writes a number. */
    readonly number: HeldNumberConventions;
    /** How it writes a date and a time. */
    readonly date: HeldDateConventions;
}

/** The locale that names .NET's InvariantCulture to a Script Core. */
const invariantName = 'invariant';

let lowerNames: ReadonlyMap<string, string> | undefined;

function byLowerName(): ReadonlyMap<string, string> {
    lowerNames ??= new Map(Object.keys(cultureTable).map(name => [name.toLowerCase(), name]));
    return lowerNames;
}

/**
 * The name the Culture Table holds `locale` under, or `undefined` where it holds none: a Held Culture is
 * matched **by its name**, ignoring case, as .NET matches a culture's (`de-ch` is `de-CH`), and `invariant`
 * is .NET's InvariantCulture. A tag that names a Held Culture another way (`de-CH-u-nu-latn`) is not held.
 */
export function heldCultureName(locale: string): string | undefined {
    return byLowerName().get(locale.toLowerCase());
}

/**
 * The conventions the Culture Table holds for `locale` (ADR-0510), or `undefined` where it holds none. They
 * are the same in every browser and on every server, and the ones `HeldCultures.Of` gives the C# engines; a
 * locale the table does not hold is the reader's own matter (`Intl`'s data, or a refusal).
 */
export function heldCulture(locale: string): HeldCultureConventions | undefined {
    const name = heldCultureName(locale);
    return name === undefined ? undefined : cultureTable[name];
}

/** The names of the Held Cultures, as .NET spells them, in the table's order; the invariant culture, which
 * the table holds as `invariant`, is not one of them. */
export function heldCultureNames(): readonly string[] {
    return Object.freeze(Object.keys(cultureTable).filter(name => name !== invariantName));
}

/**
 * The order a short date pattern writes its year, month and day in: whether the year comes first
 * (ja-JP's `yyyy/MM/dd`) and whether the day comes before the month (en-GB's `dd/MM/yyyy`).
 */
export function shortDateOrder(conventions: HeldDateConventions): { readonly yearFirst: boolean; readonly dayFirst: boolean } {
    // A quoted run is written as it stands, and names nothing.
    const pattern = conventions.shortDate.replaceAll(/'[^']*'/gu, '');
    const year = pattern.indexOf('y');
    const month = pattern.indexOf('M');
    const day = pattern.indexOf('d');
    if (year < 0 || month < 0 || day < 0) throw new Error(`Internal: the short date pattern '${pattern}' names no year, month or day.`);
    return Object.freeze({ yearFirst: year < month, dayFirst: day < month });
}
