Product: Data
Kind: Behaviour
Docs: data#your-own-conventions-for-a-culture
ADR: 0511

`heldCulture(locale)` and `heldCultureName(locale)` throw a `RangeError` for a locale whose private-use part begins
`x-exgrid-` and does not hold conventions as `localeWith` writes them. Before, every tag the Culture Table did not hold was
answered `undefined`. `heldCultureName` answers a locale `localeWith` wrote whole, and no longer `undefined`.
