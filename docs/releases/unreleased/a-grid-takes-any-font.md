Product: ExGrid
Kind: Added
Docs: exgrid/appearance#font-size-and-family
ADR: 0630

A grid takes any font size and family: the new `font` option (`Font` in Blazor, a `GridFont`) gives a size in
pixels, a CSS family, or both. The browser measures each size and family once per page, before the first paint that
needs it, and every grid given the same font shares that reading, so grids of different sizes stand on one page, each
judging `####` by its own font. A web font that loads later is read again once; one that fails is told to the new
`onFontProblem` (`OnFontProblem`). A size taller than the row or the header can hold, and a family that could not be
drawn, are refused. `GridPresentationDefaults` gains `fontFamily` (`FontFamily`), which the Wrappers fill, and a
React Wrapper's `font` takes either its own font with recorded widths, as before, or the grid's. A grid given no font
is unchanged.
