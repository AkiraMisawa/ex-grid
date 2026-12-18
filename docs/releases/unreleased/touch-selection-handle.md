Product: ExGrid
Kind: Added
Docs: exgrid/selection#selecting-by-touch
ADR: 0700

On a touch screen a round Selection Handle stands at the corner of the selected range across from the Focus, and dragging it moves the Extent while the Focus stays, whole columns and whole rows kept whole. A touch shows it in place of the fill handle (in ExSheet's and ExPivot's grids too), a mouse click brings the mouse's presentation back, and its colour is `--ex-selection-handle-color`.
