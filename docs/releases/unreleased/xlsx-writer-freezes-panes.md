Product: Data
Kind: Added
Docs: expivot/xlsx
ADR: 0640

`XlsxWriter.AddSheet` has an overload that takes an `XlsxFrozenPanes(Rows, Columns)`, and `createXlsxWriter`'s
`addSheet` a fourth argument `{ rows, columns }`: the leading rows and columns the sheet's view freezes. Panes that
freeze nothing, or lie outside the sheet, are refused.
