# What the packages compute does not move with the .NET they run on

*Decided with the user on 2026-12-11, in the project thread "Support .NET 11 in the C# packages". The user asked
for .NET 11 to be supported (the exchange was in Japanese), and was asked on a decision card which results an
application on .NET 11 is to see: the ones .NET 10 gives, the ones .NET 11's own conversions give, or none, with
.NET 11 left unsupported. This ADR is written for the first, which was the one recommended. The user asked
whether the results should not rather differ, was told what that would cost (a filter's answer, a sum and a cell's
text depending on the runtime, and the Script Core disagreeing with the C# packages on .NET 11), and answered
in words that the results are to be the same; the card was closed by the thread with that answer, not tapped. The same day the user also asked for the packages to target
`net11.0` beside `net10.0` ([ADR-0022](./0022-packages-target-net10-and-run-on-everything-newer.md)'s note of that date):
that decision does not change this one, since a target does not choose what a runtime computes.*

This amends [ADR-0022](./0022-packages-target-net10-and-run-on-everything-newer.md) (what "runs on everything
newer" rests on, and what it takes to say a .NET is supported),
[ADR-0023](./0023-filter-and-sort-semantics-of-the-reference-implementation.md) ("numbers are compared as
`decimal`": how a `double` becomes one), [ADR-0207](./0207-the-view-state-travels-as-json-through-an-entry-point-of-exgrids-own-each-operand-with-its-type.md)
and [ADR-0064](./0064-the-snapshot-is-the-familys-immutable-data-held-in-columns.md) (which date texts are read) and
[ADR-0330](./0330-exsheet-opens-and-saves-xlsx-with-a-reader-and-writer-of-its-own.md)
section 9 (one refusal's words).

## Context

The packages target `net10.0` alone, and ADR-0022 held that every newer runtime was supported "by
construction": the assembly loads unchanged. It loads. What it computes moved.
The Upstream Watch of pull request #599 (its ADR-0530, not merged as this is written) ran the .NET suites on
.NET 11 for the first time on 2026-12-11 and 18 of 12,980 tests failed,
so 0.4.0 says that .NET 11 is not supported (ADR-0022's note of that day). The causes, measured the same day
by running the unchanged `net10.0` test assemblies on the .NET 11 runtime, are three things .NET 11 itself
answers otherwise. None has a switch that turns it back.

1. **A `double` or a `float` converted to `decimal`.** Up to .NET 10 the conversion keeps 15 significant
   digits of a `double` and 7 of a `float`. .NET 11 keeps every digit the binary value has, to a decimal's 28
   or 29: `(decimal)0.1` is `0.1000000000000000055511151231`, `(decimal)1.005` is `1.0049999999999998934…`,
   `(decimal)0.1f` is `0.100000001490116119384765625`. ADR-0023's number line was built on the conversion as
   it was. On .NET 11 a `double` of 0.1 no longer equals a `decimal` of 0.1 in `GridSource.From`, two doubles
   that differ in their sixteenth digit order and filter apart, a `float` column throws as its values cross
   to the Script Core (which reads a number exactly to fifteen digits, ADR-0350 section 16), and a format
   code writes `1.005` as `1.00` where it wrote `1.01`. Fifteen of the eighteen.
2. **An hour written 24.** .NET 11 reads `24:00:00` as the midnight that ends the day, in `Parse`,
   `ParseExact`, JSON and XML alike: `2026-01-05T24:00:00` is 6 January. Up to .NET 10 it is no time and is
   refused. A CSV date, a View State's operand and a pivot Item's date key are read through it. Two of the
   eighteen.
3. **A zip entry's checksum.** .NET 11 checks an entry's CRC-32 as its last byte is read and throws when the
   bytes do not match it. .NET 10 does not check it. One of the eighteen, an `.xlsx` refusal said in other
   words.

The Script Cores are not touched by any of this, and they already hold the answer to the first: `@ex-grid/core`
reads a `number` by the steps of .NET's conversion as it was, written out in `decimalPartsOf`, so that both
cores land a value on the same digit.

## Decision

**What a Consumer sees from the packages is the same on every .NET they run on. Where a .NET changes what one
of its own operations answers, the packages stop asking it and hold the answer themselves. The answer held is
the one the floor gives, .NET 10's, which is also the Script Cores'.**

### 1. A double is read as a decimal by the family's own steps

`DecimalReading.Of` (`dotnet/src/Shared/Readings`, compiled into each package that reads one) is the decimal
the family reads a `double` or a `float` as:

- the value is scaled by a power of ten to fifteen significant digits, a `float`'s to seven, at most 28
  decimal places, the power estimated from the binary exponent;
- the scaling is done in `double` arithmetic and the last digit is rounded half to even;
- trailing zeros are not decimal places: 0.5 is `0.5`;
- a magnitude too small for 28 places reads as 0, and one beyond a decimal's range, a NaN or an infinity
  throws, as the conversion did. ADR-0023's refusal of a non-zero value that reads as 0 stays where it was,
  with its callers.

These are the steps of .NET's `VarDecFromR8` and `VarDecFromR4`, and `decimalPartsOf`'s. **It is the same
decimal .NET 10's conversion gives, bit for bit**: on 52,000,232 values (random bit patterns, every binary
exponent a decimal reaches, amounts of two and three places, ties at the last digit, the edges of the range)
the two never differed on .NET 10, in value or in scale, and the reading wrote the same 52 million lines on
.NET 11. So nothing changes for an application on .NET 10, and an application on .NET 11 sees what one on
.NET 10 sees.

**No shipped code converts with a cast.** `dotnet/src/BannedSymbols.txt` names the conversions (`(decimal)` of
a `double` or a `float`, `new decimal(double)`, `Convert.ToDecimal` of one or of an `object`), and the build
fails on a use (RS0030) as it fails on an undeclared public member. `src/Shared/Readings` is the one place
that may ask the runtime.

### 2. An hour written 24 is refused, as it was

`DateReading` reads a date text under an exact format as .NET reads it, and refuses a text whose hour is
written 24. It is told from the result: .NET 11 reads such a text only as a midnight, and only there is the
text asked again with that 24 written 23, which reads as the clock one hour earlier exactly when the 24 was
the hour. A text .NET 10 reads costs nothing more unless it is a midnight that holds the digits `24`. The
banned symbols name `Parse`, `TryParse`, `ParseExact` and `TryParseExact` of `DateTime` and `DateTimeOffset`,
so a new reader goes through it. The CSV reader's compiled formats already refused an hour past 23 by
themselves.

Reading `24:00` everywhere, as ISO 8601 allows, is not decided here: it would be a change to what every core
reads, the Script Cores included, and nothing has asked for it.

### 3. The zip checksum is the runtime's, and is said

The packages cannot read a zip entry on .NET 11 without the runtime's check. So this one answer does move: on
.NET 11 an `.xlsx` part whose bytes do not match the checksum its zip holds is refused as `malformed`, where
.NET 10 and `@ex-grid/data-xlsx` read it. The shared case that shows it (a part that declares fewer bytes
than it inflates to) is refused on both, for the same reason and the same part; its words differ, and the
case writes both. The Docs Site says so where it says what is refused. Checking the checksum on every runtime
and in the Script Core would make this one answer too; it is a refusal no version has made. *(Decided with the
user, 2026-12-11, on a decision card: leave it as it is. The user gave no further reason. A file Excel wrote
always matches its checksum, so only a damaged file meets the difference. It stays said on the Docs Site, in
the Change Note and here.)*

### 4. A .NET is supported when the suites run on it

ADR-0022's "by construction" covered loading. **A .NET is said to be supported when CI runs layers 1 and 2 on
it on every push**, with the packages as they ship: each target built, and its test assemblies run on that
target's own runtime, with no roll-forward. That is CI's `tests` job, which builds `net10.0` and `net11.0`, runs
each test assembly on the runtime of its target, and reads back from each runner's first line which runtime it
was. The documents say ".NET 10 or .NET 11", not "or newer": .NET 12 is added with its target. The
Upstream Watch of pull request #599, once it is in, tries the previews and the hosts each week and gates
nothing; it is how the next such change is met before the release that carries it.

## Rejected

- **Take .NET 11's conversion, on .NET 11 or everywhere.** It is the more exact reading of a binary value, and
  the wrong one here: a `double` of 0.1 would not equal the 0.1 a user types, a sum of doubles would show its
  binary noise, the Script Cores would have to follow or disagree with C#, and every server written to match
  ADR-0023 would be wrong. ADR-0023 calls a change to any of its rows a breaking change.
- **Round a double correctly to fifteen digits** (format it `G15` and parse, the way back .NET's breaking
  change note suggests). Close, and not the same: of 10 million mixed values 140,598 read otherwise than on
  .NET 10, each a double whose sixteenth digit is near a half. It would change results on .NET 10 for no one's
  benefit and part C# from the Script Core.
- **A second target, `net11.0`, with the conversion chosen by `#if`.** The target is added (ADR-0022's note of
  2026-12-11), and the conversion is not chosen by it: the same source would otherwise answer differently by
  target, and the readings are the same code under both.
- **Leave .NET 11 unsupported.** It is the current release of .NET; a Consumer's application moves to it.

## Consequences

- An application on .NET 10 sees no change. An application on .NET 11 sees what it would on .NET 10, with the
  one exception of section 3.
- A Consumer's own code that casts a `double` to a `decimal` is the Consumer's, and on .NET 11 gets .NET 11's
  answer. `GridSource.From` reads the value the accessor returns, so a `double` returned as it is compares as
  it always did; one cast in the accessor does not. The Docs Site says so.
- The sample server's `CentsOf` no longer converts a `double` to a `decimal` to find its cents.
- `DecimalReading` and `DateReading` are internal. Offering the reading as public API, for a Consumer's server
  that filters in C#, is not decided: nothing has asked for it.
- When a .NET changes another answer, the watch's weekly run or the gating job shows it as a failing test, and
  it is settled as these were: held where it can be, said where it cannot.
