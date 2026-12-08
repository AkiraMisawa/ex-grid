Product: Data
Kind: Behaviour
Docs: data#cultures
ADR: 0510

`ExGrid.Data` reads the number and date conventions of 78 cultures, the Held Cultures, from a table the family holds, and no
longer from the ICU data of the machine: a Format Code and a CSV column's or suggestion's culture write and read the same
text on every server. Where your machine's ICU is not version 75 to 77 some text changes to the table's: on Ubuntu 24.04
(ICU 74) en-ZA takes a decimal comma and groups with a no-break space, en-GB's, en-AU's and en-IN's long date gains a comma,
and fi's abbreviated genitive months and he's AM and PM change; on Ubuntu 26.04 (ICU 78) de-CH, it-CH and fr-CH keep their
earlier group separators, hu-HU's and id-ID's currency keeps two decimal digits, and pt-PT's, en-IE's and es's AM and PM,
en-AU's abbreviated months and vi's short day names stay as ICU 76 held them. In a Blazor WebAssembly app, whose runtime carries data
for few cultures, a Held Culture is now written with its own conventions, where .NET alone writes another culture's or the
invariant's. A Held Culture is read by its name, so one
whose conventions you changed on the `CultureInfo` you pass is read as its name's; a culture the table does not hold is
read as you gave it. `HeldCultures.Of(culture)` answers the culture the family reads, and `HeldCultures.Holds(name)` says
whether a culture is held.
