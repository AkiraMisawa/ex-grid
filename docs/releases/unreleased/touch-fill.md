Product: ExGrid
Kind: Added
Docs: exgrid/editing#editing-by-touch
ADR: 0700

On a touch screen, a grid with `ShowFillHandle` and `OnFill` (ExSheet's too) offers **Fill** in the menu a long press opens (`gridCommandIds.fill`): the round handle then previews the cells the fill would write, nothing is written when the finger lifts, and the bar's **Apply** raises the one Fill the mouse's drag would raise, under the same refusals, while **Cancel**, Escape or a tap elsewhere writes nothing.
