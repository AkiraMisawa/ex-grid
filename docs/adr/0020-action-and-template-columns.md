# Action and Template columns are separate. Space engages the cell; Enter always moves

Columns that put custom content in cells come in **two kinds**.

| | Declared as | Render cost | Keyboard |
|---|---|---|---|
| **Action Column** | "cells in this column carry N actions", plus an icon or label from the Consumer | **plain markup; adds no boundary** | N=1 fires on Space; N≥2 enters the cell on Space |
| **Template Column** | an arbitrary `RenderFragment` | **the cell becomes a component** | enters the cell on Space |

The grounds for splitting them are the rule from
[ADR-0010](./0010-chrome-seams-column-menu-editor-loading.md) itself — **Chrome renders, the core
decides meaning**. "Pressing this makes something happen" is meaning, so the core holds it; the
icon's appearance comes from the Consumer.

## Performance: the cost is the number of boundaries, not the complexity of the content

What was expensive in the
[ADR-0003](./0003-cells-are-plain-markup-by-default-not-components.md) measurements was **800
per-cell component boundaries**.

```
Action Column    a <button> painted as plain markup inside the row component
                 → zero new boundaries. stays on the 1.90 ms (800 cells) path

Template Column  a RenderFragment is effectively a component
                 → boundaries increase. specified on every column, it heads toward
                   the measured 92.0 ms (2000 cells, fling)
```

Key input is already captured by the core in the capture phase
([ADR-0018](./0018-multiple-instances-must-be-independent.md)), so **no per-cell handler is
needed** either. Clicks can be taken once on the root and resolved from `data-` attributes. (In
fairness, around 40 visible cells means per-cell handlers would not be fatal — **it is the
componentisation that costs**.)

*(Refined while implementing selection: the click really is taken once, on the row Viewport, and
resolved by arithmetic rather than from `data-` attributes — the grid knows where every row and
column is, so it needs nothing written into the markup
([ADR-0008](./0008-selection-is-painted-by-an-overlay.md)). What it does need is for the cells to
be out of the way, so `.ex-row` carries `pointer-events: none`, which is an inherited property and
therefore covers the whole subtree.*

***This is the seam an Action or Template Column has to cross.*** *A cell that wants a click of
its own turns pointer events back on for itself **and stops the event there**. Left to bubble, it
reaches the Viewport handler with offsets measured from the button rather than from the Viewport,
and the grid would move the selection to whatever cell that arithmetic happens to name. A test
that a button in a Template Column does not move the selection belongs with that feature.)*

## Keyboard — one rule

```
Enter / Tab   navigation. ALWAYS moves; never fires anything
Space         engages with the cell's content
Esc           leaves
F2            enters Caret mode on an editable cell
```

**Space's meaning follows naturally from the kind of cell.**

| Cell kind | Space |
|---|---|
| Editable | enter Overwrite mode (as if a space were typed; ADR-0010) |
| Action (one action) | **fire it** |
| Action (several) | enter the cell. Arrows to choose, Space to fire, Esc to leave |
| Template | enter the cell |

All of these read as "engage with this cell's content", with no exceptions to remember. Space is
also the native activation key for a `<button>`, so keyboard users' fingers already know it.

### Why Enter does not fire as well

[ADR-0012](./0012-anchor-focus-and-keyboard-navigation.md) made Enter the key that cycles
column-major inside the selection. If Enter also fired in an Action Column, **an attempt to move
would chain.**

```
Holding Enter to move down a column of delete actions
  → delete row 1, move down → delete row 2, move down → …
```

Enter is a key people hold down to move, so accidents are easy. It departs by half from the web
convention (buttons also respond to Enter), but **losing vertical traversal with Enter is lighter
than the misfire**. Hunting up and down a narrow column for the row to open is an ordinary thing
to do.

Rejected:
- **Fire on both Enter and Space** — natural as a button, but the chaining risk above.
- **Space always fires; Enter fires only for non-destructive actions** — the accident is
  prevented, but **Enter's meaning varies per action** and users cannot predict it.

## With several actions, consider separate columns first

```
[Open] [Copy] [Delete]     ← three Action Columns side by side

→ left/right arrow movement IS the movement between buttons
→ Space fires. NO mode to enter
```

It reuses the horizontal cell navigation the grid already has, so **no new concept and the fastest
keyboard path**. The downsides are a row of narrow columns and empty headers.

**With two or three, split the columns first; if that is unacceptable, pack them into one cell and
use the Interactive mode.**

## "How many actions" is declared, never inferred

Space means something different at N=1 and N≥2, but **N is the number the Consumer declared**, not
a count of focusable elements in whatever markup Chrome painted.

```
❌  count the focusables inside Chrome's markup
      → the count can differ between the default and MudBlazor implementations
        = behaviour depends on the implementation

✅  read the number of actions the Consumer declared
      → the core knows it. whatever Chrome paints, it does not change
```

ADR-0010's "Chrome does not decide meaning" is preserved.

## Four rules that always accompany a Template Column

- **A template is rendering only; the value accessor (`Column.Get`) is still required.** Template
  columns still need sorting and filtering. **This is a hole MudBlazor's `MudDataGrid` actually
  fell into** — Consumers had to walk `RenderedColumns` to map column GUIDs back to property names
  ([ADR-0009](./0009-filter-panel-contract.md)). A column with no value (actions only) is
  **declared unsortable and unfilterable**.
- **Copy does not use the template.** It uses `Column.Get` and the format
  ([ADR-0005](./0005-copy-refuses-rather-than-truncates.md)). Otherwise **a button's HTML ends up
  pasted into Excel**.
- **`####` does not apply to template columns**
  ([ADR-0016](./0016-column-width-and-overflow.md)). Overflow handling is about cells that paint a
  value; whether a template's content fits is the Consumer's responsibility.
- **Hold the template on the column definition; do not construct it per render.** A new lambda
  each time makes the `Column` look changed and **slips past row memoisation** — the same trap as
  "cache delegates in a field" in ADR-0003.

## What the implementation settled

*(Written while implementing. Three of these refine predictions this ADR made; they are
left visible rather than edited away.)*

**A template rides inside the row's boundary, it does not add one.** The prediction above
was that "a `RenderFragment` is effectively a component" and that boundaries would
increase toward the measured 92.0 ms. In the event the fragment is rendered **inline in
the row component**, so it adds no boundary at all and stays inside the row's
memoisation — a template column costs whatever its content costs, and nothing for
existing. The warning the prediction was protecting still stands, just for a different
reason: heavy content in forty visible cells is heavy content, and a fragment constructed
per render still hands every row a changed column and defeats memoisation.

**The seam is closed with `stopPropagation` on the cell, not `pointer-events` on it.**
Everything under `.ex-row` is `pointer-events: none` so the Viewport can hit-test by
arithmetic (ADR-0008). What turns them back on is the **control**, never the cell: the
grid's own `.ex-action` button, or a Consumer's control marked `.ex-interactive` inside a
template. The cell element carries `@onmousedown` and `@onmousemove:stopPropagation`
(**not** `@onmouseup` — see below) and catches what bubbles out of that control — an ancestor's own `pointer-events: none`
does not stop a bubbled event from reaching a handler on it. The consequence is the one
worth having: **the inert parts of an Action or Template cell still select**, because they
never became event targets, while a press on a button never reaches the Viewport's
arithmetic. A drag crossing a button pauses over it, for the same reason.

**`mouseup` is deliberately not stopped.** It is the one of the three that carries no
position into the Viewport's handler — that handler only ends the drag. Swallowed with the
other two, a drag released over a button would leave the grid still dragging, and the next
move with a button held (pressing that same button and pulling off it) would extend the
old selection to the pointer.

**The refusal for a value-less column lives in the query engine.** An Action Column
declares no value, so `ColumnInfo.IsQueryable` is false and `GridQueryEngine` refuses a
sort or a filter naming it, by name. Sorting every row by nothing would silently shuffle
the result — refusing is the same rule as refusing to copy rather than truncate
(ADR-0005).

**An Action Column's header is empty by default**, which answers the question this ADR
left open only halfway: the width is answered (Auto measures the declared labels —
ADR-0016), the column menu is not, because there is no column menu yet.

### A row may withhold an action *(note of 2026-12-10, issue #572)*

This ADR had an Action Column declare the same actions for every row, and
[ADR-0059](./0059-expivot-is-a-pivot-table-drawn-by-exgrid-as-its-consumer.md) made the pivot's expand
button a Template Column for that reason. A Consumer then met the other side of it: a grid that keeps
blank rows below its records, to type a new record into, painted its one action, "open the record", on
every blank row. The button was pressed, and announced, and fired on Space, and all the Consumer could do
was refuse afterwards. **A control whose one outcome is a refusal is the grid being quietly wrong**, and a
Template Column is the wrong price for it: the cell becomes the Consumer's content, and Space stops firing.

**Decision: an Action Column may declare which of its actions a row carries.** The column still declares
its actions once; beside them it may declare a rule, `actionAvailable(row, action)`, answering true or
false. *(Put to the user on 2026-12-10 as a choice: the rule is the column's, declared where its actions
are, as `tone` and `validate` are, or a grid option beside `cellState` that would name the column back.
The pull request that carries this note builds the first, the one recommended; this sentence becomes
"decided with the user" when they have chosen, and the note is rewritten if they choose the other.)*

| | |
|---|---|
| Script Core | `actionColumn(name, actions, { actionAvailable })`, read as `GridColumn.actionAvailable` |
| Blazor | `GridColumn<TRow>.ActionColumn(…) with { ActionAvailable = (row, action) => … }` |

- **A withheld action has no button.** Nothing is painted, nothing takes a press, nothing is in the
  accessibility tree. A cell whose row carries none of the column's actions is an empty cell.
- **In a cell that carries some, a withheld action keeps its place.** The place is the button's own box,
  laid out by the browser from the same label and class, hidden (`ex-action-withheld`: `visibility:
  hidden`, disabled, `aria-hidden`), and it stands for no action. Left out instead, the buttons after it
  would move up, and a press aimed where *Open* stood on the row above would land on *Delete*: the same
  accident as this ADR's chaining Enter, arrived at by the pointer. The grid still never measures: the
  place is laid out, not computed.
- **Space follows the count declared, not the count a row carries.** One declared action that the row
  withholds: Space does nothing, and says nothing, since no control stands there to refuse. Several
  declared: Space enters the cell on the **first action the row carries**, the arrows, Home and End step
  over what it withholds, and a cell that carries none is not entered. A row that carries one of several
  is still entered, never fired by the first Space, so Space means one thing on every row of a column
  ("How many actions" is declared, never inferred).
- **A press is judged against the row as it is now** ([ADR-0142](./0142-a-write-lands-as-the-user-entered-it-and-a-change-under-the-editor-is-told.md)).
  A button that stood when it was pressed, on a row whose new version withholds the action, fires nothing:
  the press is refused, kind `action`, reason `actionWithheld`, naming the row as it is now, and said in
  the live region in its own words (`key-refusal-action-withheld`), since the row is still there. An
  Interactive cell whose chosen action a new version of its row withholds is no longer Interactive. Blazor
  asks the rule again as the press arrives over the circuit, of the column as declared then.
- **The rule answers from the row alone, of any Row Kind.** It is asked once per declared action as a row
  is painted, a group or a total row among them, and a row is painted again only when a new version of it
  arrives ([ADR-0003](./0003-cells-are-plain-markup-by-default-not-components.md)). A rule that reads
  anything else is handed over as a new column, which paints every row again. In Blazor it is asked as the
  row crosses, and what a row withholds crosses with it, as its Cell States do: nothing per cell is asked
  across the wire. An answer that is not true or false is refused by name.
- **The Auto width is unchanged**: measured from every declared label, whatever a row withholds
  ([ADR-0016](./0016-column-width-and-overflow.md)), so the column does not change width as rows scroll.

Rejected:
- **A grid option beside `cellState`**, `actionAvailable(row, column, action)`, as the issue first
  proposed. It reads as Cell Metadata does, but availability is not metadata held beside the rows: it is
  part of what the column declares, and a grid with two Action Columns would switch on the column's name.
- **A function on each action.** In C# a `GridAction` is not generic in the row, and the Blazor wire
  writes it as data.
- **A disabled button.** It is still painted, still named and still announced, as a control that does
  nothing: the complaint, in grey.
- **Letting the buttons after a withheld one move up**, for the reason above.

### Still open

- ~~The keyboard half of this ADR is not implemented~~ — **it is.** The capture-phase handler
  exists, and the key table maps Space to `Engage` and Escape to `Leave`
  (`GridKeys.cs`, `ExGrid.OnKeyAsync`). Enter still never fires an action, as specified.
- ~~Interactive mode itself~~ — **half** implemented, as the `Engage` / `Leave` pair.
  The way out is not a JS mode: the key gate reads "inside a cell's control" off the
  event target, so Escape returns the keyboard to the grid **whether focus arrived by
  click or otherwise** — an `'interactive'` mode string the core never set had left the
  contract dead until review caught it. Every other key stays the control's.
  *(Corrected later: this bullet once said "whether focus arrived by key or by click",
  but nothing could put focus inside a cell by key — Space did nothing on a cell with
  several actions or on a Template cell, and the editable row of the Space table above
  was not wired either. Entering needed a decision this ADR does not make, and
  [ADR-0037](./0037-entering-a-cell-never-reaches-into-content-the-core-did-not-render.md)
  makes it: over the core's own actions Interactive is a mode the core holds, with the
  keyboard left on the root and `aria-activedescendant` naming the chosen action; a
  Template's content is asked to focus itself, through a `TemplateCellContext` the
  fragment now receives instead of the bare row.)*
- ~~**Copy of a range covering an Action Column.**~~ — settled when the clipboard was
  wired: an empty cell, recorded in
  [ADR-0005](./0005-copy-refuses-rather-than-truncates.md)'s "what wiring the routes
  settled".

## Consequences

- **There are now three modes.** Selected / Overwrite–Caret (editing) / Interactive (inside a
  cell). All of them ride on the capture-phase key handling (ADR-0010).
- **Interactive is the accessible standard form.** The ARIA grid pattern is exactly "the grid is
  one tab stop, with an operation to enter a cell", and this matches it.
- **What a detail action opens happens outside the grid.** Expanding inside the row is not
  possible ([ADR-0013](./0013-fixed-row-height.md), fixed row height). Either navigate to another
  view, or expand a group so that rows increase. The grid only reports that it was pressed; the
  Consumer holds the state.
- **Action Column headers tend to be empty.** Whether the column menu (ADR-0010) and width
  handling should be identical to a value-bearing column is worth revisiting during
  implementation.
- *(Added later, by [ADR-0043](./0043-row-marks-belong-to-identity-and-are-held-by-the-consumer.md):)* **A fourth kind joins the Space table: the Mark Column.** With the
  Focus in it, Space brings the Row Mark of every row with a selected cell in that column into
  line — all marked if any was unmarked, all unmarked only if all were marked. With the Focus
  elsewhere, Space keeps the meaning this table gives it.
