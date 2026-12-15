Product: ExSheet
Kind: Behaviour
Docs: exgrid/selection#the-keyboard
ADR: 0610

The Sheet's grid carries `role="grid"` on an element of its own that owns only the Column Headings and the rows, so
its Name Box, Formula Bar and Keyboard Field are no longer the grid's children and axe-core no longer reports
`aria-required-children` on a Sheet (issue #628). The Sheet's root has no role.
