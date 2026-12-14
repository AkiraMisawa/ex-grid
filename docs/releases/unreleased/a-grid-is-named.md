Product: ExGrid
Kind: Fixed
Docs: exgrid/selection#the-keyboard
ADR: 0620

A grid now has an accessible name. Its root and, on a grid that edits, its Keyboard Field carry `aria-label`: the
new `ariaLabel` option (`AriaLabel` in Blazor, also on ExSheet and ExPivot) in your words, or "Grid" in the words
`commandLabel` answers for the id `grid` (`gridLabelIds.grid`, `GridLabelIds.Grid`). axe-core's `label` rule no
longer fails on `input.ex-key-field`, and a screen reader that tabs in is told which grid it is in. A blank name is
refused.
