Product: ExPivot
Kind: Added
Docs: expivot/layout#label-filters
ADR: 0641

A row or column field of a Pivot Layout takes a **Label Filter**, Excel's fourteen comparisons on the Item's label
(`PivotLabelFilter`, `SetLabelFilter` / `setLabelFilter`), with `?`, `*` and `~` as Excel reads them. The engine
judges it and asks the Pivot Source with the failing Items hidden, so a Pivot Source of a Consumer's own needs no
change. A layout that carries a filter is saved as JSON version 2, which an earlier version refuses rather than
showing the report unfiltered.
