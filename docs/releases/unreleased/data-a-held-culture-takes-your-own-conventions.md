Product: Data
Kind: Added
Docs: data#your-own-conventions-for-a-culture
ADR: 0511

A Held Culture takes conventions of your own. `HeldCultures.With(culture, conventions)` answers a read-only `CultureInfo`
whose number and date conventions are the Culture Table's with the members you give in a `CultureConventions` changed
(`NumberConventions`, `DateConventions`: the table's members, each optional). Pass it wherever the family takes a culture,
or set it as the current culture. Its `Name` is the Held Culture's, and it writes itself as a name that carries the
conventions: `HeldCultures.NameOf(culture)` answers that name and `HeldCultures.Named(name)` the culture of one. A culture
the table does not hold, the invariant culture, and conventions that could not be read back (a digit in a separator, a
decimal separator equal to its group separator, a short date pattern that names no year, month or day) are refused, naming
the member.
