Product: ExGrid
Kind: Added
Docs: exgrid/data#pinned-rows-and-a-totals-line
ADR: 0600

`PinnedRowCount` and `PinnedTrailingRowCount` (`pinnedRowCount` and `pinnedTrailingRowCount` in the browser) hold the
result's first rows under the header and its last rows at the bottom edge while the rest scroll between them. They are
rows of the result, so a press, a drag, a copy, an edit and the keys reach them as any other row, and a Sort or a Filter
changes which rows they are. `GridSource.From` takes a `trailingRows` function that puts a totals line after whatever
the Filter and the Sort leave, asked again whenever the result changes; a source of your own says it can serve pinned
rows by being an `IPinnedRowsSource<TRow>` (`setPinnedRows` and `pinned` in the browser), or the grid refuses the count
by name.
