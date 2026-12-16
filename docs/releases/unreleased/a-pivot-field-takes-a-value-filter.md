Product: ExPivot
Kind: Added
Docs: expivot/layout#value-filters-and-top-10
ADR: 0641

A row or column field of a Pivot Layout takes a **Value Filter**: Excel's eight comparisons on an Item's total in a
Value Field, or Top 10's top or bottom Items, percent or sum (`PivotValueFilter`, `SetValueFilter` /
`setValueFilter`), offered in a placed field's menu as **Value Filters…** and **Top 10…**. An inner field's filter is
judged under each parent apart and reaches the Pivot Source as Item paths, which a source takes only when its
features say `ExcludesPaths` / `excludesPaths`; the sources built over records or a Snapshot do, and a Consumer's own
source that does not is refused with a message rather than shown unfiltered.
