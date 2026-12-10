Product: ExGrid
Kind: Fixed
Docs: exgrid/appearance#built-in-chrome-or-mudblazor-s
ADR: 0410

In ExGrid for React with a Chrome of its own (`@ex-grid/mantine`, `@ex-grid/mui`, or your `chrome` prop), keys typed while a
commit's answer was still out (`onEdit` or `validate` answering a promise) could end in an uncaught error once the answer
came, `The cell editor's contents drew no text field to commit`, with the editor left open and the keys after it lost. A key
that opened the editor was followed by the next one before React had rendered the editor's field. A word typed after
`Ctrl`+`F` the same way went to a cell's editor, not the find field, and where that editor was the built-in one the word was
written to the cell. The grid now holds the inputs behind a key that
opens a menu, a panel or the Cell Editor until that part is rendered, so the same keys end in the same cells typed fast or
slow. ExSheet for React holds the same way, for its Format Cells too. Since 0.3.0. If a test of yours dispatches two events
from script in one task, the second now waits for that render: read its result after a microtask, not at once.
