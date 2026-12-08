Product: Data
Kind: Added
Docs: data#your-own-conventions-for-a-culture
ADR: 0511

`@ex-grid/data` exports `localeWith(locale, conventions)`: a Held Culture with conventions of your own, as a locale to pass
wherever a `locale` or a `culture` is taken. `conventions` is a `CultureConventions`, the Culture Table's `number` and
`date` parts holding only the members to change, and the locale is the culture's name with a BCP 47 private-use part that
carries them, the name `HeldCultures.NameOf` writes in C#. `heldCulture` reads it, so a grid, a Format Code, a CSV
column's culture, a pivot and a Board read your conventions. `machineLocale(locale)` answers the culture's own name, to
hand `Intl`.
