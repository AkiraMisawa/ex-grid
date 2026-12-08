Product: ExPivot
Kind: Behaviour
Docs: data#your-own-conventions-for-a-culture
ADR: 0511

`PivotReportSettings.CultureName` is the culture's name as `HeldCultures.NameOf` gives it, which carries the conventions
of your own where the culture has some, and `ToOptions()` reads it back with `HeldCultures.Named`. A server that turns the
name into a culture itself calls `HeldCultures.Named`: `CultureInfo.GetCultureInfo` reads such a name as the plain culture.
For a culture without conventions of its own nothing changes.
