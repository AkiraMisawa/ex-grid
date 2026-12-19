Product: ExGrid
Kind: Added
Docs: exgrid/appearance#font-size-and-family
ADR: 0630

`onGridFontLoaded` in `@ex-grid/core` tells a Consumer that sized something with the text-geometry helpers that a
face of the grid's font has loaded, once the font has been measured again, so the helpers asked again answer with it.
