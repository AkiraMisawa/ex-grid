# A column's menu moves and sizes it without a drag

*Decided with the user on 2026-12-14, in the project thread "Build accessibility evidence set": asked
"How should a column be resized and reordered without dragging?", the user chose **"Column menu: Move
and Width…"** — the ▾ menu that Alt+↓ opens gains Move left, Move right and Column width…, which opens a
number field in the popover. The other options put in front of the user were keys on the header itself
(Alt+Shift+arrows, Excel has none), and a Name Box-style command line; both are under "Rejected".*

## Context

A column's width changes by dragging its header's grip ([ADR-0016](./0016-column-width-and-overflow.md),
FN-12 to FN-12c), and its place by dragging its header ([ADR-0011](./0011-selection-is-rectangles-in-index-space-and-is-dropped-on-reorder.md),
inside the places [ADR-0032](./0032-tiered-headers-are-declared-rectangles-not-a-column-tree.md)'s Header
Groups allow). Both were pointer only. WCAG 2.2's 2.1.1 (Keyboard, A) asks that every function be
operable from a keyboard, and 2.5.7 (Dragging Movements, AA) that a function done by dragging can be done
with a single pointer without one. The self-assessed conformance report the same ask calls for could
only have said "Does not support" for both.

Excel's own paths are its ribbon's Format ▸ Column Width… dialog, a number typed in characters, and Cut
and Insert Cut Cells for an order. The grid has no ribbon; the column's one popover
([ADR-0044](./0044-alt-down-opens-one-popover-the-commands-above-the-filter.md)) is where its column
commands already are, reached by Alt+↓ from the Focus or a press on the ▾, and its keyboard is already
settled ([ADR-0039](./0039-a-popover-takes-the-keyboard-and-may-hold-popups-of-its-own.md)).

## Decision

1. **Three commands join the column's menu**, after Size to fit, with the ids `move-left`, `move-right`
   and `column-width` (`GridCommandIds.MoveLeft`, `MoveRight`, `ColumnWidth`), worded by the Chrome as
   every command is ([ADR-0036](./0036-the-context-menu-is-the-column-menu-shape-over-a-selection.md)):
   "Move left", "Move right" and "Column width…" in the built-in English. A Chrome that draws the menu
   draws them by id; the MudBlazor Wrapper gives them Material icons.
2. **A move is a drag one place over.** Move left drops the column at the nearest boundary left of it
   that a header's drag could drop it at, and Move right at the nearest one right of it; the grid reports
   the whole order through `onColumnOrderChanged` / `OnColumnOrderChanged`, exactly as the drop would.
   The boundaries are the drag's own (`dropBoundaries`), so a move never takes a column into or out of a
   Header Group, and a column outside a group passes the whole group in one move. A move is enabled only
   where a reorder is heard and such a boundary exists. It is taken against the columns as they stand
   when it runs, by the column's name (spine 6). It moves the one column, not the Selection's whole
   columns: a menu is a column's.
3. **The Focus comes back on the moved column.** A reorder drops the Selection (ADR-0011), and a keyboard
   user left with no Focus after each move would have to find the column again before the next one. So
   a move remembers the Focus's row, by its Row Key where the source keys its rows, and the moved
   column's name, for the columns push that answers it, exactly as a Header Group's toggle remembers its
   Focus ([ADR-0400](./0400-a-header-group-draws-a-toggle-and-notifies-and-the-consumer-holds-its-columns.md)
   section 9): the push places the Focus there, and only the Focus, never the Selection. Anything that
   places or drops the Focus first, a key, a press, another source, lets it go, so the outcome does not
   depend on how long the push took (spine 6). With no Focus when the move ran, nothing is remembered.
4. **Column width… opens the grid's own form in the popover**: a labelled number field holding the
   column's declared width, selected so that what is typed replaces it, then OK and Cancel. Enter in the
   field is OK; Escape, Cancel and a press elsewhere close it as every popover closes, changing nothing.
   It is enabled only where a width change is heard. Its words are the Chrome's by id
   (`ColumnWidthLabelIds`): the dialog's name "Column width, {column}", the field's label "Width in
   pixels", the buttons, and the refusal.
5. **A typed width lands as a grip's drag does** (FN-12c): on every whole column the Selection covers
   where the column is one of them, each bounded below by its own MinWidth, decided before the first is
   heard, and reported through `onColumnWidthChanged` / `OnColumnWidthChanged`. The unit is the pixel the
   grid's widths are declared in, not Excel's character: a character's width is the font's, and the grid
   does not measure (rule 2).
6. **A width the form cannot honour is refused, never brought into range** (spine 1). A width that is not
   a whole number, is under the column's MinWidth, or is over the form's ceiling is refused where it was
   typed: the field keeps the keyboard and its text, selected, carries `aria-invalid`, and is described by
   the refusal, "Enter a whole number from {min} to {max}.", which the live region also says. Nothing is
   reported. A clamped width would be a width nobody asked for, shown as if it had been.
7. **The ceiling is 4,096 px, or the column's MaxWidth where that is more.** MaxWidth bounds what the grid
   computes, not a user's width (ADR-0016), so it cannot be the form's bound; a drag has the screen's
   edge as its own. 4,096 px is wider than any display the grid is drawn on at 100%; Excel's Column Width
   stops at 255 characters, about 1,790 px at its default font.

## Consequences

- Every Chrome's column menu shows three more items. A menu slot (ADR-0390, ADR-0410) is handed them with
  the rest, and a test that lists a menu's commands lists them.
- The Blazor adapter asks `CommandLabel` for the form's ids too (`ColumnWidthLabelIds`), so a Consumer
  translating the grid translates the form.
- The form's look is the stylesheet's (`.ex-width-form`); the Wrappers' stylesheets style it inside their
  popovers as they style the find panel.
- KB-50 and A11Y-24 in the Definition of Done hold it, in layer 2 and in layer 3 on `/features` under both
  Chromes with keys alone.
- ExSheet and ExPivot draw their own column commands and are not changed here; where their grids show
  ExGrid's column menu, the commands follow the same rules (enabled only where heard).

## Rejected

- **Keys on the header (Alt+Shift+← / →, Alt+Shift+↑ / ↓ for the width)**, as some web grids bind them.
  Excel has none, so a user brings no expectation to them, they collide with selection keys under
  Shift, and a key that resizes by a step makes a width typed nowhere. Not the user's choice.
- **A command typed in the Name Box or a command line** ("width B 120"): a syntax of the grid's own that
  nobody would find, and no Excel user would type.
- **Clamping an out-of-range width to the bound**: quietly a width nobody asked for (spine 1).
- **Moving the Selection's whole columns together**, as a header's drag of a selected unit does: a column's
  menu speaks for its column, and a menu item whose reach depends on a Selection the user cannot see from
  the menu would surprise. A drag remains the way to move several.
