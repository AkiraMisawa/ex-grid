# A Held Culture's conventions are read from the family's Culture Table, not from the machine

*Decided with the user on 2026-12-07, in the project thread "Research how grids avoid OS locale drift" (the
exchange was in Japanese; it is given here in English). Asked whether a result changes with the operating
system's version, the user was shown that it does, how AG Grid and MudBlazor stand to the same question, and
that `@ex-grid/pivot-engine` already holds a generated table of 75 cultures while every C# engine reads the
machine. The proposal was: the C# engines read the same generated table; the Docs Site says how far each
culture was checked; a Consumer gets a way to put its own conventions over a culture's; CI's Linux runners
are pinned. The user said that looks right, and to do all of it except the comparison with Windows' own data,
which comes later. The rule that a culture is read by its name, which cultures are held, what the table does
not hold and where each copy lives are this ADR's, inside that frame; they are stated in the pull request,
and a different answer is a rewrite of this ADR.*

This amends [ADR-0071](./0071-a-sheets-cell-format-is-document-data-painted-on-white-paper.md) (its note of
2026-12-07, whose single correction this replaces),
[ADR-0370](./0370-the-whole-family-moves-to-typescript-and-blazor-only-adapts-it.md) (sections 3 and 10: where
the C# side reads a culture from),
[ADR-0064](./0064-the-snapshot-is-the-familys-immutable-data-held-in-columns.md) (a CSV column's culture) and
[ADR-0041](./0041-ci-runs-every-layer-and-layer-three-gates-on-linux.md) (the runner's image is named).

## Context

.NET holds no culture data of its own. On Linux and macOS it reads the ICU the operating system has, on
Windows either ICU or Windows' own tables, and in a Blazor WebAssembly app the reduced ICU the app was
built with. So `CultureInfo.GetCultureInfo("de-CH")` is a name, and what stands behind it is the machine's.

The family's C# side read that: `ExGrid.Data`'s Format Code and CSV reading, `ExSheet.Engine`,
`ExPivot.Engine`, Format Cells' draft and `ExSheet.Xlsx`. A server that formats a pivot's labels, computes a
Sheet Document's Values or writes an `.xlsx` therefore wrote another text after an operating system update,
with no change of ours. This component shows money. A figure that regroups itself, or loses its decimals,
because the server was patched is the quiet error the spine's first rule refuses.

**What was measured** (2026-12-07, .NET 10.0.7, `dotnet/tools/culture-table -- differences`), over the 78
cultures the table holds:

- **ICU 76.1 to ICU 78.3 (Ubuntu 26.04's): 23 members differ.** de-CH and it-CH group with the apostrophe
  U+0027 where they grouped with U+2019, fr-CH with U+0027 where it grouped with U+202F; hu-HU's and
  id-ID's currency has no decimal digits where it had two; pt-PT's morning is `a.m.` where it was
  `da manhã`; en-IE's is `am` where it was `a.m.`; es's and es-ES's designators take another space;
  en-AU abbreviates June and July otherwise; vi's short day names change.
- **ICU 74.2 (Ubuntu 24.04's) to ICU 76.1: 18 members differ.** en-ZA's decimal separator is a point where
  76 has a comma, and its groups a comma where 76 has a no-break space; en-GB's, en-AU's and en-IN's long
  date gains a comma; fi's abbreviated genitive months and he's AM and PM designators change.

So two supported Ubuntu versions already disagreed, before 26.04 made CI red
(ADR-0071's note of 2026-12-07). `@ex-grid/pivot-engine` never had the problem: it formats from a table
generated from .NET once, and refuses a locale the table does not hold.

## Options considered

- **Format nothing, AG Grid's way.** AG Grid's default for a number is `String(value)`, and a culture's
  text is the application's `valueFormatter`. The family cannot take it: Excel-like display of a typed
  value, a pivot's labels and a Sheet's number formats are what it is for, and a Consumer who formats
  everything itself has the same machine underneath.
- **Carry ICU with the app** (`Microsoft.ICU.ICU4C.Runtime`, app-local ICU). It is a setting of the
  application's `runtimeconfig.json`, which a library cannot give its Consumers; the package stops at ICU
  72.1 (2023-10) and covers Windows and glibc Linux only.
- **Correct each difference as it is found**, as ADR-0071's note did for de-CH's separator. It finds a
  difference only after a machine showed it, and 41 members would each need a line of code.
- **Pin CI's image and nothing else.** CI is green, and a Consumer's server still writes what its own ICU
  holds.
- **Hold the conventions as data, generated once and read everywhere.** Taken.

## Decision

### 1. The Culture Table, and the Held Cultures

The family holds a **Culture Table**: for each **Held Culture**, the number and date conventions .NET gave it
on one named version of ICU. Today that is .NET 10.0.7 on ICU 76.1, the flake's, which is what
`@ex-grid/pivot-engine`'s table was written from on 2026-11-02 and what every version up to 0.3.0 showed on
a machine with ICU 75 to 77.

- **The Held Cultures are 78**: the 75 Gregorian cultures written in Latin digits that
  `@ex-grid/pivot-engine` held, specific and neutral, and en-PH, en-NG and az-Latn-AZ, the three other
  Gregorian cultures whose strings `tests/GlyphWidths` measures. The invariant culture is in the table for
  the Script Cores; C# reads .NET's own, which is the same on every machine.
- **What an entry holds** is what a number, a currency amount, a percentage, a date and a time are written
  with: the separators, group sizes, digits, signs, symbols and patterns of `NumberFormatInfo`; the standard
  patterns, the designators, the separators, the first day of the week, the week rule and the names of the
  days and months, genitive ones included, of `DateTimeFormatInfo`.
- **What it does not hold stays the machine's**, and is said here so that nobody takes it for held:
  how text is compared and ordered (`CompareInfo`, which orders a pivot's text Items) and cased; the name of
  an era, which .NET lets no one set (the table holds it for the Script Cores); a culture's list separator,
  which .NET derives and `tests/cases/data/list-separators.json` already records; any calendar but the
  Gregorian. th-TH, whose calendar is the Buddhist one, is therefore not held.

### 2. A Held Culture is read by its name

Wherever the C# side is given a `CultureInfo`, it reads `HeldCultures.Of(culture)` (`ExGrid.Data`, public;
`ExSheet.Engine`, which references no package, compiles the same source in):

- **A culture whose name the table holds is the table's.** The answer is a read-only culture of that name
  whose number format is built from the table alone, and whose date format has every member .NET lets be set
  written from the table, each standard pattern as the only one of its kind. The given object's own
  conventions are not read. One whose separators a Consumer changed is read as its name's.
- **Any other culture is answered as it was given**: the invariant culture; a culture the table does not
  hold, whose conventions stay the machine's or the Consumer's own; a culture given another calendar than
  the Gregorian.
- **Why by name, and not "the machine's unless changed".** The engine cannot tell the apostrophe ICU 78
  gives de-CH from one a Consumer set, which ADR-0071's note already met. A rule that compared the object
  with the machine's culture would make the outcome depend on the machine again. A Blazor adapter has
  passed only the culture's name to its Script Core since 0.3.0 (ADR-0370 section 10), so a changed
  `CultureInfo` never reached what a Blazor screen shows.
- **This is a behaviour change, and is said as one** in the Change Note: a Consumer who changed a Held
  Culture's conventions on a `CultureInfo` and passed it to a C# engine sees the table's. What a Consumer
  uses instead is section 6's.

Where it is applied: `FormatCode.Format`, a CSV column's and a CSV suggestion's culture, a `Sheet`'s and a
`Workbook`'s culture and every member of `ExSheet.Engine` that takes one, `PivotOptions.Culture` and a
report's settings, and Format Cells' draft. `Sheet.Culture`, `Workbook.Culture` and `PivotOptions.Culture`
answer the culture that is read.

### 3. Excel's corrections stay on top

The table is .NET's data, which is CLDR's as ICU carries it. Excel's text is Windows'. Where the two were
found to differ, ADR-0071's corrections still apply after the table is read: Windows' abbreviated month
names, the yen sign, en-US's negative currency in brackets. `NumberFormat.GroupSeparatorOf`, the one
correction that existed only because ICU 78 differed from ICU 76, is removed: the table holds de-CH's
U+2019, and holds hu-HU's two currency digits, which that note left open.

### 4. One writer, three copies, each held to one file

`dotnet/tools/culture-table` reads the machine's cultures and writes, in one run
(`dotnet run --project tools/culture-table -- write ..`, from `dotnet/`, on the flake's .NET):

- `tests/cases/data/held-cultures.json`, the table as data, which says the runtime and the ICU it was
  written from;
- `dotnet/src/Shared/Cultures/HeldCultureTable.cs`, compiled into `ExGrid.Data` and `ExSheet.Engine`;
- `packages/pivot-engine/src/culture/culture-table.ts`, which `dotnet/tools/pivot-oracle` wrote before.
  *(Since 2026-12-08 it is `packages/data/src/culture/culture-table.ts`: see the note under section 6.)*

xUnit holds the C# copy to the JSON file by asking `HeldCultures.Of` for every Held Culture and comparing
every member, so the test also proves that nothing of the machine's shows through: it passes unchanged on
ICU 74.2, 76.1 and 78.3. Vitest holds the Script Core's copy to the same file.

### 5. The table changes only when someone writes it again

A newer ICU, a newer .NET or a correction reaches the family as a diff of three generated files in a pull
request, read as a change to what the family shows, with a Change Note for each culture it alters.
`dotnet run --project tools/culture-table -- differences ..` says, without writing anything, what the
machine it runs on would change: it is how the lists under Context were made, and how a Windows machine's
own data (`System.Globalization.UseNls`) is compared when that is done.

### 6. What is not decided here

- **How far each culture was checked.** The Docs Site's page on cultures says it in three steps:
  conventions that were read against Excel on Windows (en-US, en-GB, de-DE and ja-JP, as far as ADR-0071
  and the Windows runs asked); conventions compared with Windows' own data (none yet); and conventions that
  are CLDR's as .NET read them, unchecked (every other Held Culture). **The comparison with Windows' data is
  owed**, put off by the user on 2026-12-07.
- **A Consumer's own conventions for a culture.** The proposal the user agreed to has a way to put them over
  a culture's, on both platforms, so that a Consumer who finds a culture wrong is not left waiting for a
  release. Its shape is asked of the user and is its own ADR. Until then a Held Culture cannot be changed
  through a `CultureInfo`, and this is said on the Docs Site. *(Decided on 2026-12-08:
  [ADR-0511](./0511-a-held-culture-takes-a-consumers-own-conventions-and-carries-them-in-its-name.md). A
  Held Culture is still read by its name, and the name may carry the Consumer's conventions.)*
- **The Script Cores that still read `Intl`.** `packages/core`'s Format Code and grid culture take a
  culture's separators from `Intl.NumberFormat`, and `packages/data`'s CSV culture reads `Intl`, so for
  those a browser's ICU still decides a Held Culture's separators (ADR-0370 section 10). They move to the
  table in the pull request that follows this one. `@ex-grid/sheet-engine`'s six cultures are a table
  already, written by hand from the same .NET data. *(Moved on 2026-12-08: the note below.)*
- **A culture the table does not hold** stays the machine's under C#, and is refused by name by
  `@ex-grid/pivot-engine` and `@ex-grid/sheet-engine`. Whether C# should refuse it too is not decided.
- **A runtime that refuses a Held Culture's name.** The read-only culture is made from the runtime's culture
  of that name, so one in invariant-globalization mode that refuses the name still refuses it, and a Sheet
  Document is still opened only under a culture the runtime knows as its own (`predefinedOnly`). Whether a
  Held Culture should open wherever the engine runs is not decided.

*(Note of 2026-12-08: the Script Cores read the table.)* The third copy moved to `@ex-grid/data`
(`packages/data/src/culture/`), the package every Script Core already depends on, and is public there:
`heldCulture(locale)` answers a Held Culture's conventions and `undefined` for any other,
`heldCultureNames()` lists them. Section 2's rule holds on this side as it is written for C#:

- **By name, ignoring case**, as .NET matches a culture's. `de-ch` is de-CH; a tag that says de-CH another way
  (`de-CH-u-nu-latn`) is not held. The Script Cores name .NET's InvariantCulture `invariant`, and the table
  holds it under that name.
- **What reads it.** `packages/core`'s grid culture (a typed filter value's separators, signs, groups and date
  order) and Format Code (the same, with the texts of a number that is not finite and every name a date code
  shows); `packages/data`'s CSV culture (a column's separators, signs, group sizes, date and time separators,
  names, AM and PM, and whether its short date has the day first); `@ex-grid/pivot-engine`, as before, now
  through the same package. The order of a short date is read from the table's `shortDate` pattern.
- **A locale the table does not hold** is unchanged: the core and the CSV reader take its separators from
  `Intl`, so the browser's ICU still decides them, and a Format Code that names a month or a day is refused in
  it. `@ex-grid/pivot-engine` and `@ex-grid/sheet-engine` still refuse it by name.
- **What stays the browser's for a Held Culture**: its name in English in a refusal's words
  (`Intl.DisplayNames`), and how text is compared, as under C#.
- **What this changed, measured** against `Intl` on ICU 78.3 (Node 22), over the 78 Held Cultures. A browser
  carries data of its own: Chromium 158 gives de-CH and it-CH U+0027 as ICU 78 does, and fr-CH U+202F and
  en-IE `p.m.` as ICU 76 does, so two runtimes of the same month already disagreed. A grid's reading and a Format Code's writing: de-CH and it-CH group with U+2019 and fr-CH
  with U+202F, where CLDR 48 gives all three U+0027; he and he-IL write their signs behind U+200E, as .NET
  does; zh-SG's numeric date is read day first, as its short date pattern `d/M/yyyy` says, where the core's
  own probe of `Intl` said year first. A Format Code names months and days in all 78, where it refused 74
  for lack of a table. The CSV reader, which had read `Intl`'s parts: ja, zh and others took a month's number
  for its second name, cs took `. ` and zh-SG `年` for the date separator, fr-CA ` h ` for the time
  separator, el held only the genitive months; each is now what .NET holds, and what the C# reader reads.
  pt-PT's, en-IE's and es's AM and PM, en-AU's abbreviated months and vi's abbreviated days are ICU 76's.
- **What is typed is still read.** The table holds de-CH's group as U+2019 and he's signs behind a direction
  mark, which no keyboard types. The core's reader of a typed number takes the typed form too (ADR-0023's note
  of 2026-12-08). The CSV readers already took a hyphen-minus and a plus under every culture. A CSV whose
  de-CH numbers are grouped with U+0027 names its `thousandsSeparator`, as on the C# side.
- **Shared cases hold both platforms to it**: `shaped/format-code.json` and `data/csv-read.json` gained cases
  under Held Cultures where ICU versions differ, which xUnit and Vitest both run, so the C# and the TypeScript
  readers are held to the same text and not only to the same table.
- **What it costs.** The table is 67 KB minified, 8 KB compressed. The Shared Script every Blazor host loads
  (`ex-grid-script.min.js`) goes from 704 KB to 763 KB, 221 KB to 230 KB compressed. `@ex-grid/pivot-engine`
  no longer carries a copy of its own.

### 7. CI names its Linux image

Every Linux job runs on `ubuntu-24.04`, not `ubuntu-latest`, so the runner's operating system changes when a
pull request changes it. This is hygiene and not the fix: with section 2, the .NET suites give the same
answers on ICU 74, 76 and 78, and CI on one image does not prove that. The proof is the run under each ICU,
which is made by hand when the table or `HeldCulture` changes
(`LD_LIBRARY_PATH=<a folder holding libicu*.so.N> DOTNET_SYSTEM_GLOBALIZATION_APPLOCALICU=<N.M>`).

## Consequences

- **A .NET server writes the same text for a Held Culture on every machine**, and the same text
  `@ex-grid/pivot-engine` writes in the browser. On a machine with ICU 74 this changes en-ZA's separators,
  en-GB's, en-AU's and en-IN's long date, fi's abbreviated genitive months and he's designators to ICU
  76's; on one with ICU 78 it keeps what ICU 76 held where CLDR 48 changed it. The Change Note lists both.
- **In a Blazor WebAssembly app a Held Culture is written with its own conventions.** The app's runtime
  carries data for few cultures, and answers the rest by name with another's or the invariant's. Seen on the
  Docs Site on 2026-12-07: under hu-HU .NET alone writes `HUF1,234,567.50` and `Thursday, March 5, 2026`, and
  under de-CH `1.234.567,50`, de's conventions; read through `HeldCultures.Of` they are `1 234 567,50 Ft`,
  `2026. március 5., csütörtök` and `1’234’567.50`. The site's Example shows the two side by side. This
  closes what ADR-0071's note of 2026-12-07 left open for de-CH there.
- **`ExGrid.Data` gains `HeldCultures`** (`Names`, `Source`, `Holds`, `Of`), and `ExGrid.Data` and
  `ExSheet.Engine` each grow by the table, about 50 KB of source.
- **`dotnet/tools/pivot-oracle` no longer writes cultures.** The differential runs still build it on the
  flake's .NET; their reason, that the runner's ICU formats en-ZA otherwise, no longer holds for a Held
  Culture, and the job is left as it is.
- **`tests/GlyphWidths/corpus.json` is unchanged**, so the measured widths stand: the corpus was generated
  on ICU 76, which is the table's.
- **Notes on other ADRs**, each saying what changed: ADR-0071 (the note of 2026-12-07), ADR-0370 (sections
  3 and 10), ADR-0064 and ADR-0041.
