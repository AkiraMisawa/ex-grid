// A culture's number and date conventions, as .NET's NumberFormatInfo and DateTimeFormatInfo hold them
// (ADR-0370, section 10). The engine formats labels and values from the family's Culture Table (ADR-0510),
// never from `Intl`, so a figure does not change with the runtime's ICU. The table is @ex-grid/data's, which
// every Script Core reads a Held Culture from; the C# engine reads its own copy and not the machine, so a
// .NET server pivots in the same conventions whatever ICU it runs on. Both copies are held to
// tests/cases/data/held-cultures.json.

import { heldCulture, heldCultureName, heldCultureNames } from '@ex-grid/data';
import type { HeldCultureConventions, HeldDateConventions, HeldNumberConventions } from '@ex-grid/data';

/** NumberFormatInfo's members the formats read. Patterns are .NET's numbers for them. */
export type NumberCulture = HeldNumberConventions;

/** DateTimeFormatInfo's members the formats read, for the Gregorian calendar. */
export type DateCulture = HeldDateConventions;

/** One culture's conventions. */
export type CultureData = HeldCultureConventions;

/** A culture the engine formats in: its .NET name, `invariant` for the InvariantCulture, and its
 * conventions. */
export interface Culture {
    readonly name: string;
    readonly data: CultureData;
}

/** The locale that names .NET's InvariantCulture. */
const invariantName = 'invariant';

/** The culture of a locale, a BCP 47 tag or `invariant`, matched as .NET matches a culture name, ignoring
 * case. A locale the table does not hold is refused with a `RangeError` naming it: formatting in some other
 * culture's conventions would show figures the reader cannot trust. */
export function cultureOf(locale: string): Culture {
    const name = heldCultureName(locale);
    const data = heldCulture(locale);
    if (name === undefined || data === undefined) {
        throw new RangeError(`The locale '${locale}' is not one the pivot engine formats in; it holds ${pivotLocales().join(', ')}.`);
    }
    return Object.freeze({ name, data });
}

/** The locales the engine formats in, by their .NET names. */
export function pivotLocales(): readonly string[] {
    return Object.freeze([invariantName, ...heldCultureNames()]);
}
