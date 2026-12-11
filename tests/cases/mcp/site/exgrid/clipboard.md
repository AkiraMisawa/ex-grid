# Clipboard

> ExGrid · The documentation of the cases' site. [This page in a browser](https://akiramisawa.github.io/ex-grid/exgrid/clipboard). [Every page as Markdown](https://akiramisawa.github.io/ex-grid/llms.txt).

Copy and paste behave as a spreadsheet user expects.

## Copy

Select cells and press Ctrl+C. Set `CopyAnswer` to answer a copy yourself.

### Why a copy refuses

Past `CopyCellCap` the grid copies nothing. A total of a truncated copy would be too small.

## Paste

A paste whose shape does not fit the selection is refused whole.

```razor
<ExGrid CopyCellCap="2_000" />
## not a heading: a line of an Example
```

### Why a paste refuses

It never spills past the selection. `OnRefused` carries the reason.

## API

### `GridCopyRequest`

The ranges being copied.

### Why a paste refuses

A second section of the same heading, as an API table may repeat one.
