# The grid is an element of its own that owns the rows, and the root is its frame

*Decided with the user on 2026-12-15, in the project thread "Fix grid root ARIA children", for issue #628:
three options were put on a decision card (section 4), option A was recommended and built while the card
waited, and the user chose A. Status: **decided**.*

This amends [ADR-0033](./0033-the-accessibility-surface-is-owned-by-the-root-not-by-cells.md) (where
`role="grid"`, the totals, the tab stop and `aria-activedescendant` are written) and
[ADR-0080](./0080-a-keyboard-field-holds-the-keyboard-so-an-ime-can-start-on-a-selected-cell.md) (what holds
the keyboard on a display-only grid). It leaves [ADR-0018](./0018-multiple-instances-must-be-independent.md)
as it is: every listener stays on the root.

## Context

ADR-0033 put `role="grid"` on the root because the capture-phase key listener is there, so DOM focus lived
there too. Everything else the root holds then became the grid's child as far as WAI-ARIA is concerned:
the scroller, the status live region, the Keyboard Field, the Cell Editor, the layers, and on a Sheet its
Name Box and Formula Bar. A grid may own only `row` and `rowgroup` elements (WAI-ARIA 1.2, required owned
elements), so axe-core 4.14 reported `aria-required-children` as **critical** on every grid of every page
(issue #628, 2026-12-15), and on a display-only grid also `scrollable-region-focusable`, because the
scroller said `role="presentation"` while it was focusable (`tabindex="-1"`), and a focusable element's
presentational role is ignored.

What was measured on the React DemoHost before the change, over every page:

- `aria-required-children` on every grid root: the scroller and the status region on every grid, and the
  Name Box, the Formula Bar and their buttons on a Sheet.
- `scrollable-region-focusable` on every display-only grid.
- Chromium's accessibility tree did hold the rows under the grid, through the presentational scroller,
  so a screen reader was likely unaffected in practice. The markup was still wrong by the specification,
  and a checker a Consumer runs on their own page reported it against them.

## Decision

### 1. The grid element

**`role="grid"` moves from the root to a new element, the Grid Element** (`.ex-table`, id `<prefix>grid`),
the first child of the spacer. It carries everything ADR-0033 wrote on the root for the grid pattern:
`role="grid"`, `aria-multiselectable`, `aria-rowcount`, `aria-colcount`, the tab stop and, while the grid
holds the keyboard itself, `aria-activedescendant`. It also carries the grid's name, `aria-label`, which
[ADR-0620](./0620-a-grid-is-named-and-its-keyboard-field-carries-the-name.md) wrote on the root
(merged first, on 2026-12-15). It has no size (sticky at the spacer's top left,
`0 × 0`, `overflow: hidden`, `pointer-events: none`), so it paints nothing and takes no press.

**It owns its rows by reference**: `aria-owns` names the header, and a `rowgroup` box (`.ex-rows`) in the
Viewport and in each Pinned Rows band that holds that place's painted rows. A box is listed only while it
is in the document. The boxes are plain blocks, not `display: contents`: Chromium dropped a
`display: contents` element named by `aria-owns` from the tree (measured 2026-12-15). They take no press
(`pointer-events: none`), or they would stand between the pointer and the Viewport that reads the cell by
arithmetic (ADR-0004). Where the rows lie in the DOM, and so every sticky offset, stacking order and
geometry, is unchanged: the rows moved one level down inside their own place.

**Everything that is not a row stays where it was and is no longer inside the grid**: the scroller, the
layers, the Keyboard Field, the Cell Editor, the status region, the Formula Bar and the Name Box are
descendants of the root but not of the grid element, so the accessibility tree has them beside the grid.

### 2. The root is a frame

The root keeps every listener (ADR-0018), `aria-busy`, the instance's ids and its `data-*` marks, and
has **no role**. It takes `tabindex="-1"`: it is not a tab stop, but focus a script or a test gives it
(`root.focus()`, a click on its frame) is handed on to the element that holds the keyboard, as focus on
the scroller already was (ADR-0033's hand-off). A Prerendered grid's root still has no `tabindex` until
its listener is attached (A11Y-20).

### 3. The tab stop

- **A grid with a Keyboard Field**: the field is the tab stop (ADR-0080, unchanged), the grid element has
  `tabindex="-1"`, and the field carries `aria-activedescendant` as before.
- **A display-only grid**: the grid element is the tab stop (`tabindex="0"`) and carries
  `aria-activedescendant`. Before, the root did. The focus ring is still drawn on the root, from the grid
  element's `:focus-visible`.

A Consumer who called `focus()` on the root still lands the keyboard in the grid. A Consumer who read
`role`, `aria-rowcount`, `aria-colcount` or `aria-activedescendant` from the root, or checked
`document.activeElement === root`, reads the grid element now: a behaviour change, said in the Change Note.

### 4. The options that were put to the user

- **A, every grid owns rows only** (recommended, and chosen by the user). As above.
- **B, the scroller becomes the grid.** Smaller in code, but the scroller also holds the layers, the
  Keyboard Field and the Cell Editor, so `aria-required-children` stays on every grid; it would fix the
  scroller's role and nothing else.
- **C, no change to the markup**, only a note in the conformance report that axe's finding is known and
  the tree reads correctly. It leaves a critical finding on every Consumer's page.

The card's wording of A said the inputs would move out of the grid in the DOM. The build kept them where
they are and took the rows into the grid by reference instead, because moving the Keyboard Field and the
Cell Editor out of the Viewport would have changed their stacking and their sticky geometry. What a
reader of the tree meets is what the card described.

## Rejected inside A

- **`aria-owns` on the root, with the inputs left as DOM children.** axe counts a grid's DOM children
  as well as what it owns by reference, and Chromium keeps a DOM child in its parent's subtree unless
  another element owns it. Taking the role off the element that holds the inputs is the only way they
  leave the grid.
- **`display: contents` rowgroups**: dropped from the tree by Chromium when named by `aria-owns`.

## Consequences

- axe-core over every React DemoHost page reports neither `aria-required-children` nor
  `scrollable-region-focusable` on a grid. Left, and not this ADR's: the Keyboard Field's missing name
  (`label`, issue #629, ADR-0620), a chart's `nested-interactive`, and a DemoHost page's own sample tabs.
- `aria-owns` is the one place a reader's support matters: NVDA, JAWS and VoiceOver follow it for a grid's
  rows, and Chromium's tree, which they read, holds the rows under the grid (A11Y-27). No screen reader
  was run (ADR-0033, "Verified against the accessibility tree, not a screen reader").
- Layer 3 reads the tree for it (`aria-rows.spec.mjs`, A11Y-27): on a grid that edits, a display-only grid,
  a Sheet, a grid with Pinned Rows, and with a Cell Editor open, the root has no role, the grid element
  owns rows and rowgroups only, each rowgroup holds rows, and no text field is inside the grid.
- A `rowgroup` box now wraps the rows. A Consumer's stylesheet that selected `.ex-viewport > .ex-row`
  selects `.ex-viewport > .ex-rows > .ex-row`; `.ex-row` alone still matches.
