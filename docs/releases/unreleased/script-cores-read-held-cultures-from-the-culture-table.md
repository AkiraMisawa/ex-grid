Product: ExGrid
Kind: Behaviour
Docs: data#cultures
ADR: 0510

The Script Core reads a Held Culture's conventions from the family's Culture Table and no longer from the browser's
`Intl`, so a grid's `locale` reads a typed filter value, and a Format Code writes a number or a date, the same in every
browser and as a .NET server writes it. In Chrome 158 de-CH and it-CH group with `’` again, where the browser's `Intl`
now gives an apostrophe, and fr-CH keeps its narrow no-break space in a runtime whose ICU gives it an apostrophe too
(Node 22's does). he-IL's signs are written behind
a direction mark, as .NET writes them. zh-SG's typed date is read day first. A Format Code that names a month, a day, or
AM and PM is written in all 78 Held Cultures, where it was refused outside en-US, en-GB, de-DE and ja-JP. A typed
apostrophe still reads as de-CH's group separator and a typed hyphen as he-IL's minus. A locale the table does not hold
reads `Intl` as before.
