Product: ExGrid
Kind: Added
Docs: exgrid/columns#resizing--reordering-and-hiding
ADR: 0700

Every column menu has **Select column** (`gridCommandIds.selectColumn`, `GridCommandIds.SelectColumn`), and while touch is the input it adds **Resize by dragging** and **Move by dragging** (`resizeColumn`, `moveColumn`), which stand a round handle in the header whose drag resizes or moves the column through the same notifications as the mouse's drags. A column menu therefore shows one more item than before, and two more after a touch.
