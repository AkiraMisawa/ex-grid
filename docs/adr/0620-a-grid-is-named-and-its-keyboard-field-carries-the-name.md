# A grid is named, and its Keyboard Field carries the name

*Decided with the user on 2026-12-14, in the project thread "Name the Keyboard Field input", for issue
#629: three ways to name the field were put to the user before any code was written, and the user chose
the grid's name (section 1). Status: **decided**.*

This amends [ADR-0033](./0033-the-accessibility-surface-is-owned-by-the-root-not-by-cells.md) (what the
root emits) and [ADR-0080](./0080-a-keyboard-field-holds-the-keyboard-so-an-ime-can-start-on-a-selected-cell.md)
("What assistive technology is given"). It stands beside
[ADR-0580](./0580-the-cell-editors-field-is-named-by-its-cell-and-described-by-its-mode.md), which names the
Cell Editor's field by its cell; why the Keyboard Field is not named that way is section 4.

## Context

axe-core 4.14.1, run by a Consumer's suite on ExGrid 0.3.0 under the React adapter, reports `label`
(critical) on `input.ex-key-field`: a form element with no accessible name. Reproduced on `main` at
5c71868 on the React DemoHost's `/editable-rows` (issue #629).

The Keyboard Field (ADR-0080) is a real `<input>` and the grid's one tab stop on a grid that edits. It
cannot leave the accessibility tree: it holds DOM focus, and a focused element that is `aria-hidden` or
presentational is exposed anyway (`aria-hidden-focus`, and ARIA's rule that a focusable element ignores
`role="none"`). So it needs a name. A reader that lands on it says "edit text" and nothing about which grid
it types into.

The root it stands in has no name either. ADR-0033's table emits `role="grid"`, the counts and the active
descendant, and no `aria-label`: the W3C ARIA Authoring Practices grid pattern asks for one ("the grid
element has a label provided by `aria-labelledby` or `aria-label`"). No axe rule fails a nameless grid, so
no suite saw it; it is the same gap one level up.

## Decision

### 1. A grid has a name, the Consumer's or the Chrome's

`GridOptions.ariaLabel` (Blazor: `AriaLabel`) is the grid's accessible name, in the Consumer's words:
"Trades", "Positions by desk". Unless given, the name is the Chrome's words for the label id `grid`
(`gridLabelIds.grid`), resolved through `commandLabel` as every word of the core's is (ADR-0036, ADR-0203):
"Grid" in English, "グリッド" in `japaneseGridWords`.

- **A blank name is refused**, given as the option or answered by `commandLabel` for `grid`: a
  `TypeError` that names this ADR. A name of nothing is the defect this ADR closes, said quietly.
- **ExSheet and ExPivot pass theirs on.** `createSheet`'s and `createPivot`'s `ariaLabel` (Blazor:
  `AriaLabel`) is their grid's name; unless given, the grid's Chrome words name it. A pivot's details
  view is a grid of its own and keeps the Chrome's words.
- **Changing it** rewrites the name in place, as any option the root carries is; no row renders for it
  (A11Y-14).

### 2. The root and the Keyboard Field carry the same name

The root carries `aria-label` set to the name, on every grid. On a grid that edits, the Keyboard Field
carries `aria-label` set to the same name, whether it is `readonly` over the Focus cell or not (ADR-0080).
A reader that tabs into the grid hears the grid it is in, "Trades, edit text", and then the Focus cell its
active descendant names, as before.

- **Written, not referenced.** `aria-labelledby` pointing at the root would give the same name today, but
  a name computed through a reference to a `role="grid"` depends on how each engine reads an element whose
  role takes no name from its content. The same words written twice cannot come apart: both come from one
  value, written in the same render.
- **The name does not change as the Focus moves.** The Focus cell is the active descendant's to say
  (ADR-0033): what a reader announces on an arrow is the cell, and the field's own name, which it says on
  arriving, stays the grid's.

### 3. A Chrome does not name the grid

The core writes both attributes, under every Chrome. A Wrapper may not touch the accessibility surface
(ADR-0030); its words arrive through `commandLabel` like any Chrome's, so swapping the Chrome changes the
words of the default only where the Consumer asked for other words.

## Considered options

1. **The grid's name, a Consumer option with the Chrome's words as its default** — chosen by the user. It
   answers the question the issue says a reader is left with, which grid, and closes the root's missing
   name with it.
2. **The Chrome's words alone**, with no option. The smallest change and enough for axe, but two grids on
   a page are both "Grid", and the Consumer has no way to tell them apart for a reader.
3. **The Focus cell's name**, ADR-0580's `{column}, row {row}`, rewritten as the Focus moves. Consistent
   in form with the Cell Editor's field, but the field's name would change at every arrow, which a reader
   may announce as a change of the focused element's name, beside the active descendant that already says
   the cell: one move read twice. The Cell Editor's field has no active descendant over the cells, so the
   two cases differ.
4. **Taking the field out of the tree.** Not possible while it holds DOM focus (Context), as ADR-0080
   already says of `aria-hidden`.

## Verified against the tree

As ADR-0033's section of 2026-10-13 has it, no screen reader is run. Layer 2 asserts the attributes on the
root and the field, the default and the Consumer's name, the Japanese words, the refusal of a blank name and
a name changed in place (A11Y-26). Layer 3 reads Chromium's accessibility tree over the DevTools protocol:
the focused node is a `textbox` whose computed name is the grid's, under the root's `grid` of the same name
(A11Y-26). axe-core 4.14.1's `label` rule, the issue's finding, was run by hand against the React DemoHost's
`/editable-rows` for the pull request and reports nothing; the suite does not carry axe-core.

## Consequences

- **Every grid gains a name**, a display-only one included: the root says "Grid" where it said nothing.
  A Consumer with several grids on a page names each.
- **One label id joins `gridLabelIds`** (`grid`), public in `@ex-grid/core` and as `GridLabelIds.Grid` in
  C#, with Japanese words in `japaneseGridWords`. A Consumer whose `commandLabel` answers every id it knows
  sees one more.
- **The conformance report's 4.1.2** names the root and the field with their name.

## Amended: the name is on the Grid Element *(2026-12-15, [ADR-0610](./0610-the-grid-is-an-element-of-its-own-that-owns-the-rows-and-the-root-is-its-frame.md))*

Section 2's "the root carries `aria-label`" now reads "the Grid Element carries `aria-label`": `role="grid"`
moved from the root to an element of its own that owns only the rows, and the name went with the role. The
Keyboard Field keeps its own `aria-label`, the same name, as section 2 decided.
