# The conformance report's open gaps are closed where a stylesheet or a key closes them

*Asked for by the user on 2026-12-15 (Asia/Tokyo), in the project thread "Build accessibility evidence set",
after the self-assessed conformance report named what was still open: "まだ足りないと言ってるやつは対応しないの？"
("aren't you going to fix the ones it says are still missing?"). How each gap is closed is this ADR's own, and is
stated in the pull request.*

This amends [ADR-0582](./0582-forced-colours-reach-every-stylesheet-the-family-ships.md) (its Consequences left a
Sheet's Fill and the Mantine and MUI Wrappers open), [ADR-0010](./0010-chrome-seams-column-menu-editor-loading.md)
(the column menu's button) and [ADR-0270](./0270-a-charts-tooltip-shows-every-series-at-the-pointers-position.md) (the chart's
tooltip), and changes four rows of `docs/accessibility-conformance-report.md`.

## Context

The report of 2026-12-14 listed, as known limitations:

- **A chart's tooltip could not be dismissed without moving the pointer** (WCAG 1.4.13). It follows the pointer
  over the plot and covers part of it.
- **In ExSheet the edited cell had no frame under forced colours.** Excel's look draws the frame with the Focus's
  outline outside the cell and gives the Cell Editor's own outline no width. Forced colours bring the Focus's
  border inside the cell (ADR-0582), where the field, opaque and above it, covers it: looked at under Chromium's
  emulation, the edited cell was told from its neighbours by its caret alone.
- **A Sheet cell's Fill was dropped under forced colours**, as every ground is, though a Fill is document data,
  as a swatch is, which ADR-0582 kept.
- **The Mantine and MUI Wrappers were not assessed.** Looked at under the emulation: MUI marks the menu item the
  keyboard is on, and both mark the chosen completion candidate, by a ground alone, and those went. Mantine's menu
  items are buttons that keep their focus ring.
- **The ▾ was 16 CSS pixels wide and the resize grip 5** (WCAG 2.5.8, 24 by 24), each beside other targets in the
  header cell.

## Decision

### 1. Escape dismisses a chart's tooltip, wherever the keyboard is

While a tooltip stands, the chart hears `keydown` on its document, in the capture phase, and an Escape there
takes the tooltip away and nothing else: the guide and the band stay, the key goes on to whatever has the
keyboard, and nothing is prevented. The tooltip stays away while the pointer reads the same point, and comes
back at the next point it reads, or after it leaves and returns. The listener is added when a tooltip appears and
removed when none stands, and on `destroy`, so it is attached only while it is owed and answers only this chart's
tooltip (CLAUDE.md's rule for a listener on the document, ADR-0350 section 6's note of 2026-11-01). A pointer
over the plot is not where the keyboard is, so a listener on the chart's root would hear the Escape only when the
chart held the focus, which is the case 1.4.13 is not about.

### 2. Under forced colours a Sheet's Cell Editor draws the frame itself

`ex-sheet.css`'s forced-colours block gives `.ex-sheet .ex-viewport > .ex-editor` an outline two pixels wide, inside
its box, in the core's `--ex-editor-outline` colour (Highlight unless a Wrapper names one). Only the width is set,
as the rule that zeroes it outside forced colours sets only the width; an edit whose keyboard is elsewhere is
still drawn one pixel wide by the core's rule of four classes (ED-27).

### 3. A Sheet cell's Fill is kept under forced colours

A cell carrying a Fill class takes `forced-color-adjust: none`: its Fill and its own Font colour stay, Excel's
black where it names none, as a picture of the document would. A cell with no Fill takes the system's colours as
the rest of the Paper does. Excel's own contrast behaviour was not read; the reason is ADR-0582's for the swatches:
the colour is the document's, and a range filled to say something says it under any theme. A Consumer who wants
the system's colours everywhere sets `forced-color-adjust: auto` on `.ex-sheet .ex-cell`.

### 4. The Mantine and MUI Wrappers restate what they mark by a ground

Each Wrapper's `styles.css` gains a forced-colours block. MUI outlines its menu item under the keyboard
(`.Mui-focusVisible`) or the pointer, and both outline the chosen completion candidate, in Highlight, two pixels
inside, as the core's own items are (ADR-0582). The rest of each Wrapper is its design system's components, whose
own forced-colours look is theirs.

### 5. The ▾ takes a press 24 CSS pixels wide

The button gains a `::before` band that reaches left from its box into the header cell's padding, by
`24px - --ex-menu-button-width` and never by more than `--ex-cell-padding-x`. A standard header keeps that padding
bare between the label's room and the button, so the band covers no label, moves nothing and changes no
arithmetic: the Auto header estimate already charges the padding and the button. At the default metrics (a 16
pixel button, 8 pixels of padding, a 28 pixel header) the press is 24 by 28. A press there opens the menu where it
used to fall on the header cell. A compact header (ADR-0500) has no padding beside its Header Box, so it takes no
band and its ▾ stays 16 pixels wide. Nor does a header cell holding a control of its own besides its label: the
Mark Column's box stands centred in a cell 40 pixels wide and overflows into the padding, and the band took its
presses (found by CI's MK-6 on 2026-12-15, a click on the box that never landed).

### 6. The resize grip meets 2.5.8 through its equivalent

The grip stays five pixels: a wider grip would take presses from the header cell beside it, and its width is
geometry the core computes with (UX-1). Column width… in the same column's menu (ADR-0581) sets a width with
targets of at least 24 pixels, which is the criterion's Equivalent exception.

## Considered and rejected

- **Hearing the chart's Escape on its root only.** It would answer only while the chart has the keyboard.
- **Widening the ▾'s box itself.** The box is the band the label's room is measured against (ADR-0028), so the
  label would lose eight pixels.
- **Giving the compact header's ▾ a band over the label's end.** A press on the last letters of a label would open
  the menu instead of sorting, which is a change in meaning made for a target's size.

## Consequences

- The report's 1.4.13 row says Supports; 2.5.8 says Supports for the standard header and keeps the compact
  header's ▾ as a known limitation.
- DoD A11Y-25 holds the ▾'s press, and UX-22 the Sheet's frame and Fill and the MUI menu.
- Verified under Chromium's emulation, light and dark. No real contrast theme and no screen reader was run
  (ADR-0033's section of 2026-10-13).
