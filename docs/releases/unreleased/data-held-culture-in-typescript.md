Product: Data
Kind: Added
Docs: data#cultures
ADR: 0510

`@ex-grid/data` exports the Culture Table: `heldCulture(locale)` answers a Held Culture's number and date conventions,
matched by name whatever its case, and `undefined` for any other locale; `heldCultureNames()` lists the 78 Held Cultures,
`heldCultureName(locale)` answers the name the table holds a locale under, and `shortDateOrder(conventions)` says whether
a culture's short date has its year or its day first. They are the conventions `HeldCultures.Of` gives in C#.
