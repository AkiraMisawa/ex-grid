# A Held Culture takes a Consumer's own conventions, and carries them in its name

*Decided with the user on 2026-12-08, in the project thread "Research how grids avoid OS locale drift" (the
exchange was in Japanese; it is given here in English).
[ADR-0510](./0510-a-held-cultures-conventions-are-read-from-the-familys-culture-table-not-from-the-machine.md)
left open how a Consumer puts its own conventions over a Held Culture's (its section 6). The user was asked
which shape that takes, with three options: **data in the table's own shape**, only the members to change,
the same on TypeScript and C# and reaching what a Blazor screen shows; a marked `CultureInfo` read as it
stands, on C# alone for now; or nothing yet. The user chose the first. The card said that data is passed
"beside `locale`". Section 2 below instead puts it **inside** the value a locale or a culture already is,
for the reason given there. That, the members that can be changed, what is refused and that ExSheet refuses
such a culture for now are this ADR's, inside the user's choice; they are stated in the pull request, and a
different answer is a rewrite of this ADR.*

This amends [ADR-0510](./0510-a-held-cultures-conventions-are-read-from-the-familys-culture-table-not-from-the-machine.md)
(section 2: a Held Culture is still read by its name, and the name may now carry conventions; section 6: the
seam it owed) and [ADR-0370](./0370-the-whole-family-moves-to-typescript-and-blazor-only-adapts-it.md)
(section 10: the name a Blazor adapter gives its Script Core).

## Context

Since ADR-0510 a Held Culture is written from the Culture Table, the same on every machine, and a
`CultureInfo` whose separators a Consumer changed is read as its name's. That closed the only way a C#
Consumer had to say "our Swiss desk groups with a plain apostrophe", and the Script Cores never had one. The
table is CLDR's data as .NET read it once. For 74 of its 78 cultures nobody has compared it with what the
culture's own users expect (the Docs Site says so), so a Consumer who finds a convention wrong must be able
to correct it without waiting for a release of ours.

**What the seam must not do**, from the spine's first rule: lose the correction on some path and write the
table's value there. A locale reaches a reader as a string through about forty call sites in the Script
Cores (a grid's operand reading, the Format Code, a pivot's labels, values and field list, a Board's grids,
the CSV readers), and a culture reaches a C# reader as a `CultureInfo` through `FormatCode.Format`, the CSV
options, `PivotOptions.Culture`, a report's settings and the Blazor adapters, which hand their Script Core
the culture's name alone.

**What was measured** (2026-12-08; Node 22 on ICU 78.3, Chromium 158, .NET 10.0.7 on ICU 76.1):

- A BCP 47 tag with a private-use part, `de-CH-x-exgrid-…`, is taken by `Intl.getCanonicalLocales`,
  `Intl.NumberFormat`, `Intl.DateTimeFormat`, `Intl.Collator`, `Intl.Locale` and `toLocaleLowerCase` as
  de-CH, at 41 characters and at 1,814, in Node and in Chromium. `Intl.DisplayNames(…).of(tag)` throws a
  `RangeError` for it at any length.
- `CultureInfo.GetCultureInfo("de-CH-x-…")` answers the culture named `de-CH`, with `predefinedOnly` too: .NET
  drops the private-use part without a word.

## Options considered

- **A second option beside every `locale`.** What the card's wording describes. Every reader that takes a
  locale would take the conventions too, and every caller would pass both. A reader that forgot would write
  the table's value, the screen would look right, and no type would say so: the forty sites are strings
  today. A report's settings, a Board's spec and every Blazor option list would grow the same second member.
  Rejected for that failure, not for the work.
- **A registry: define a culture once under a name of the Consumer's, then name it.** One global table that
  every instance on the page reads and any of them writes (ADR-0018), with an outcome that depends on which
  ran first (the spine's sixth rule). A server and its browser would each have to be told. Rejected.
- **A locale that is an object.** The honest type, and a change to every signature that takes a locale, on
  both platforms' public surfaces. Rejected as a breaking change larger than the seam.
- **The conventions travel in the value itself.** Chosen: section 2.

## Decision

### 1. A culture's conventions: the table's shape, only the members to change

A Consumer gives **culture conventions**: a value with the Culture Table's two parts, `number` and `date`,
holding only the members to change, under the table's own member names. It is the same data on both
platforms: an object in TypeScript (`CultureConventions`), and in C# a record of optional members
(`CultureConventions`, with `NumberConventions` and `DateConventions`, in `ExGrid.Data`).

- **Every member the table holds can be given**, and the three the C# copy holds beside the Script Cores'
  (`firstDayOfWeek`, `calendarWeekRule`, `shortestDays`), which a Script Core carries and does not read.
  Two cannot: `era`, which .NET lets no one set, and `useGenitive`, which is derived from the month names
  as .NET derives it.
- **Only a Held Culture takes them.** A culture the table does not hold has no entry to change, and the
  invariant culture is what machine-readable text is written in: both are refused by name.
- **A month's name beside a day follows its name.** Where the table's genitive names are the month names
  (en-US), giving `months` alone changes both lists, and `abbreviatedMonths` likewise. Where the culture has
  genitive forms of its own (ru-RU), each list is changed only by being given. .NET leaves the genitive
  list alone in both cases, so that `d MMMM` would go on writing the old name.
- **Giving conventions to a culture that has some** changes those members and keeps the rest.

### 2. The conventions travel in the culture's name

**TypeScript.** `localeWith(locale, conventions)` (`@ex-grid/data`) answers a locale: a string to pass
wherever a `locale` or a `culture` is taken. It is the Held Culture's name with a BCP 47 private-use part
that holds the conventions:

    de-CH-x-exgrid-pmrg45ln-mjsxeir2-pmrgo4tp-ovyceorc-e4rh27i

`heldCulture` reads it: the answer is the table's entry with the given members changed. So every Script
Core that reads a Held Culture from the table (ADR-0510's note of 2026-12-08) reads the Consumer's
conventions, with no change to its own code and no second option to forget. `heldCultureName` answers the
whole name, so two locales with different conventions are never one cache key, and `machineLocale` answers
the Held Culture's own name, which is what the few places that still ask `Intl` (how text is compared and
cased, a language's display name) hand it.

**C#.** `HeldCultures.With(culture, conventions)` answers a read-only `CultureInfo` to pass wherever a
culture is taken, or to set as the current culture. Its `Name` is the Held Culture's, so .NET treats it as
that culture, and its `ToString()` is the same name TypeScript writes. `HeldCultures.Of`, which every
reader already applies, answers such a culture as it is. A clone of one is still one: the conventions are
the ones `With` was given, whatever was changed on the clone afterwards, which is ADR-0510's rule that the
object's own values are not read. The culture is of a type of its own, derived from `CultureInfo`, and is
known by what it writes itself as and not by that type: `ExSheet.Engine` compiles the shared reader in and
references no package (ADR-0047), so it could not know a type of `ExGrid.Data`'s. Two such cultures are
equal when their names are, and neither equals the plain culture.

**Between the two.** `HeldCultures.NameOf(culture)` is the name a Script Core takes, and
`HeldCultures.Named(name)` the culture of a name one gave. Every Blazor adapter sends `NameOf`, so the
conventions reach what a Blazor screen shows, and a report's settings carry the name both ways.

**The name is exact.** The private-use part is `x-exgrid-` followed by the conventions as JSON (the two
parts and their members in the table's order, no space, a string escaping only `"` and `\`), in UTF-8, in
RFC 4648's base 32 with lower-case letters and no padding, in subtags of eight characters. Both platforms
write the same name for the same conventions, which a shared case holds them to, and a name that is not the
one they would write for what it holds is refused: there is one name per value.

**Why inside the value, where the card said beside it.** The data the user chose is unchanged: the same
members, the same shape, both platforms, Blazor's screens. What differs from the card's sentence is where it
rides. Beside the locale it can be dropped at any of forty hand-offs and the figure still looks plausible;
inside it, a reader either reads the conventions or refuses the name. The cost is a locale that is not
readable at a glance, and a name `Intl` or `CultureInfo.GetCultureInfo` would read as the plain culture
(the measurements above), which is why `machineLocale` and `Named` exist.

### 3. What is refused, the same on both platforms

Conventions are checked when they are given, and again when a name is read. Refused, naming the member:

- a member the table does not have, or a value of the wrong kind;
- an empty text, except a group separator and the currency symbol;
- a control character or an unpaired surrogate in any text;
- a digit in a decimal separator, a group separator or a sign: a number could not be read back;
- a decimal separator equal to its group separator, once the change is applied (the number's, the currency
  amount's and the percentage's each);
- a count of decimal places outside 0 to 99, and a pattern number outside .NET's range for it;
- group sizes that are not one to nine digits each, where only the last may be 0;
- a list that is not seven day names or twelve month names, or holds an empty one;
- a short date pattern that does not name a year, a month and a day, since the reading of a typed date
  takes its order from it;
- `firstDayOfWeek` outside 0 to 6 and `calendarWeekRule` outside 0 to 2.

Any other pattern is the Consumer's, as one set on a `DateTimeFormatInfo` is: it is checked by the writer
that reads it.

### 4. ExSheet refuses such a culture, for now

`@ex-grid/sheet-engine` holds its own six cultures (ADR-0071), `ExSheet.Engine` corrects a Held Culture's
text to Excel's by the culture's name (ADR-0510 section 3) and keeps what it built by that name, and a Sheet
Document records its culture by name. A culture with conventions would be read as its name's in some of
those places and not in others. So both engines **refuse it by name** (`ExSheet.Engine` with a
`NotSupportedException`, the Script engine with its `RangeError`), and so does the Blazor component, which
sends `NameOf`. What a Consumer's conventions mean beside Excel's corrections, and what a Sheet Document
then records, is ExSheet's own decision and is owed.

### 5. What is not decided here

- **ExSheet**, as above.
- **A culture the table does not hold.** It takes no conventions; under C# a Consumer still changes its
  `CultureInfo` directly, as before ADR-0510.
- **What the table does not hold** stays the machine's with conventions too: how text is compared and cased,
  an era's name, a list separator, a language's display name. A pivot's "shown at" time is still written by
  `Intl` for the Held Culture's own name, which is ADR-0510's matter and not this seam's.
- **Conventions as a file.** Neither platform reads them from JSON text or writes them to it as a public
  member; the name is the only serialised form.

## What holds it

- `tests/cases/data/culture-conventions.json`, run by Vitest and by xUnit: 14 cultures given conventions and
  the name written for each, 29 conventions refused and 24 names refused. The names in the file were written
  by the Script Core; the C# side was written apart from it and wrote the same ones on its first run.
- Shared cases of the readers, each naming a culture by a name with conventions: the Format Code's
  (`shaped/format-code.json`), the CSV reader's (`data/csv-read.json`) and a pivot report's
  (`pivot/aggregation.json`), so the two platforms write and read the same text under the same conventions.
- bUnit holds each Blazor adapter to the name it sends (ExGrid, ExPivot, ExBoard) and ExSheet to its
  refusal; xUnit holds a report's settings to carrying the name both ways.

## Consequences

- A Consumer corrects one member in one place and every figure follows, on a server, in a browser and on a
  Blazor screen, with the correction named in the Consumer's own code and not in a fork of the table.
- A name with conventions is long: de-CH with a group separator of its own is 58 characters, and with every
  member the table holds 2,672. It is a value to pass, not to show. A Consumer that hands its locale to `Intl` itself passes
  `machineLocale(locale)`, and one that hands a name to .NET itself calls `HeldCultures.Named`.
- `heldCulture` and `heldCultureName` now throw a `RangeError` for a name that says it carries conventions
  and does not hold valid ones. Before, any tag the table did not hold was answered `undefined`.
- A regenerated table changes what a culture with conventions shows only in the members the Consumer did
  not give.
