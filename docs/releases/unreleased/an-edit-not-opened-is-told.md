Product: ExGrid
Kind: Added
Docs: exgrid/editing#a-column-that-asks-the-row
ADR: 0650

Where a column's `editable` asks the row and the row answers no, the grid now tells you that an edit was asked for:
`onEditNotOpened(cell)` (`OnEditNotOpened` in Blazor) is raised when a key, typed text or a double click would have
opened the Cell Editor there. The grid still opens, paints and says nothing, so an application can say why in its own
words. A grid that does not listen is unchanged.
