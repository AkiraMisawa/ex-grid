Product: ExGrid
Kind: Behaviour
Docs: exgrid/selection#the-keyboard
ADR: 0610

`role="grid"`, `aria-rowcount`, `aria-colcount` and a display-only grid's tab stop and `aria-activedescendant` move
from the grid's root to an element of their own inside it, which owns the header and the rows and nothing else, so
axe-core no longer reports `aria-required-children` or `scrollable-region-focusable` on every grid (issue #628). The
root has no role and `tabindex="-1"`, and hands focus given to it on; a page that read those attributes from the root,
or compared `document.activeElement` with it, reads them from `[role=grid]` inside it. The painted rows now sit in a
`.ex-rows` box: a stylesheet that selected `.ex-viewport > .ex-row` selects `.ex-viewport > .ex-rows > .ex-row`.
