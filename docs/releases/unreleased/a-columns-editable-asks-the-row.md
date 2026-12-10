Product: ExGrid
Kind: Added
Docs: exgrid/editing#a-column-that-asks-the-row
ADR: 0520

A column's `editable` may ask the row: `editable: row => row.open` in React, and `EditableWhen` on a column declared
`editable: true` in Blazor. A cell whose row answers no opens no Cell Editor, and a paste, a fill or a Delete whose target
covers one is refused whole as `TargetCellNotEditable`, the grid naming the cell (issue #573). Three reasons are new, and a
`switch` of yours that lists every member needs them: a paste's `TargetCellNotEditable` and `TargetRowsUnavailable`, and an
edit discarded as `CellNoLongerEditable`. A Replace All's request names the columns that ask the row
(`RowEditableColumns`), and `GridSource.From`'s `Replace` takes your columns to answer for them.
