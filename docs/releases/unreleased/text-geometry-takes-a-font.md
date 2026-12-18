Product: ExGrid
Kind: Added
Docs: exgrid/appearance#font-size-and-family
ADR: 0630

The helpers for sizing columns beside a grid, `cellTextMeasure`, `gridTextGeometry`, `gridCellMetrics` and
`gridHeaderRequiredPx`, take the grid's `font` with the `document` it is drawn in, and charge text by the widths the
browser measured for that font, the ones the grid judges `####` by. A font given without its document is refused.
