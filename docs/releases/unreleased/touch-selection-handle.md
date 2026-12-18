Product: ExGrid
Kind: Added
Docs: exgrid/selection#selecting-by-touch
ADR: 0700

On a touch screen a round Selection Handle stands at the corner of the selected range across from the Focus.
Dragging it moves the Extent while the Focus stays, keeps whole columns and whole rows whole, and never changes a
cell. A touch shows it and a mouse click brings back the mouse's presentation, the fill handle where one is
declared; a device that reports no fine, hovering pointer starts with it. Its colour is
`--ex-selection-handle-color`, the Focus outline's unless set.

ExSheet's and ExPivot's grids show it too, in place of the fill handle while touch is the input; Fill by touch
arrives from the action menu in a later part of 0.6.0.
