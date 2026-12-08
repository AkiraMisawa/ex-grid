Product: Data
Kind: Behaviour
Docs: data#cultures
ADR: 0510

`@ex-grid/data` reads a CSV column's `culture` from the family's Culture Table when it names a Held Culture, as
`ExGrid.Data` does, and no longer from the browser's `Intl`: both readers now take the same separators, signs and names.
Where `Intl`'s parts had given another answer the reader changes to .NET's: a month is no longer also read by its number
under ja-JP or zh-CN, cs-CZ's date separator is `.` and fr-CA's time separator `:`, el-GR reads a month's name alone as
well as beside a day, and de-CH's thousands separator is `’` in every browser. A culture the table does not hold reads
`Intl` as before.
