Product: ExPivot
Kind: Behaviour
Docs: exgrid/selection#the-keyboard
ADR: 0610

The report's grid and a details view's records carry `role="grid"` on an element of their own that owns only their
header and rows, and a details view's records hold the keyboard on that element rather than on their root, so
axe-core no longer reports `aria-required-children` on a pivot (issue #628).
