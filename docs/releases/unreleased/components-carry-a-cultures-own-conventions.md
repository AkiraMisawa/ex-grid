Product: ExGrid
Kind: Added
Docs: data#your-own-conventions-for-a-culture
ADR: 0511

A Blazor component tells its Script Core the culture by `HeldCultures.NameOf`, so conventions of your own given with
`HeldCultures.With` reach what the screen shows: ExGrid reads them from the current culture, ExPivot and ExBoard from
their `Culture`. In TypeScript a grid's, a pivot's and a Board's `locale` takes what `localeWith` answers.
