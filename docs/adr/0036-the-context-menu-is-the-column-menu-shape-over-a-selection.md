# The context menu is the column menu's shape, aimed at a selection. Right-click moves the Focus first

*(2026-10-19, responsive/touch Q5, [ADR-0045](./0045-exgrid-is-a-desktop-grid.md): selection
actions also become reachable by a visible control and by long press. Inside Selection a long
press preserves it; outside, it selects the pressed cell before opening the actions. Scrolling
cancels a long-press candidate, and opening the menu writes no cell data. Q20 and Q24 define cancellation and the browser input boundary; timing thresholds are
implementation parameters to verify. This is a decision, not an implemented touch path.)*

*(2026-12-18, issue #658: **the long press is implemented; the visible control is not yet.** iOS and iPadOS raise no
`contextmenu` for a long press, so until then a Consumer's commands could not be reached by touch there. The Script
Core now recognizes the press itself from the browser's pointer events (`LongPress`, `dom/long-press.ts`): a primary
touch held within 10 CSS pixels for 500 ms opens the menu on the cell it landed on, read as it landed, under the rule
above. It is cancelled by its lift, by `pointercancel` (the browser taking it for a pan or a pinch), by a drift past
the slop, by a second finger and by a scroll of the rows; and it opens nothing when the row sequence moved under the
resting finger, as a gesture taken against rows that no longer stand is refused (spine rule 6). Where the browser
raises its own `contextmenu` for a touch (Android's during the hold, Chromium on Windows as the finger lifts), the menu
still opens once: the browser's event, if first, ends the timing and is answered on the cell the finger landed on; if
late, it is consumed. The menu key's `contextmenu`, which names no touch, is answered as ever. The finger's `touchend`
after a press that opened is cancelled, so the compatibility mouse press and click neither select nor close the menu.
A Pending Commit holds the press like any input (ADR-0380). As a secondary click does, a long press past an open
Cell Editor commits it first (ADR-0010); the menu's opening writes nothing of its own, which is what Q5's "opening the
menu writes no cell data" is read to mean. 500 ms is near the platforms' own long press, not read from them: a user's
longer system setting is not followed, and on Android the grid's menu may then come before the browser's event, which
is consumed. The rows' box tells WebKit, which reads `user-select` only prefixed, to select no text under a long press
and to show no callout there; its editors stay selectable. The visible control, and the touch presentation it belongs
to, stay with the touch work's ticket (`docs/specs/responsive-touch/issues/01`); until it lands, a finger reaches the
Selection's actions by the long press alone. All of this is verified in Chromium's touch emulation, not yet on a real
iPhone, iPad or Android phone, and not on the Blazor hosts.)*

A secondary click opens a menu whose items the core decides and the Consumer extends, exactly as
[ADR-0010](./0010-chrome-seams-column-menu-editor-loading.md) settled for the column menu. Almost
all of this ADR is derivation; three things were genuine choices, and a fourth was a contradiction
this decision could not be written on top of.

## What derives, and from where

| Settled by | And so |
|---|---|
| ADR-0010: *Chrome does not decide what goes in the menu* | the core owns the item list. Two Chromes offering different items would break the premise that substituting Chrome does not change behaviour |
| ADR-0010: *the Consumer can add its own commands* | "open the pricing run for this row" is a Consumer command. It was already the worked example there — "open the report for this book" |
| ADR-0010: the three ways a popover closes | the same three, unchanged: the gesture that opened it, Escape, and a pointer-down elsewhere **which keeps its own meaning** |
| ADR-0018 | one menu per instance, ids instance-prefixed |
| ADR-0021 | **no new JavaScript.** `@oncontextmenu:preventDefault` is a Blazor attribute, not a listener the grid installs — this decision adds nothing to the allowlist (ADR-0034's hover popover later did, for its own reason) |
| ADR-0013 | the menu is a popover, never an element in a row: no row height moves |

Cells are `pointer-events: none` and the Viewport is the event target, so the menu binds where
every other pointer gesture already binds.

## Right-click moves the Focus onto the cell it lands on

The component deliberately left this blank — *"what a secondary click does to a selection is Excel
behaviour that has not been specified here, and inventing it would be worse than leaving the
selection alone."* A context menu is what makes it answerable, because now the click has a
consequence.

**Outside the selection, the press moves the Focus and collapses the selection onto that cell,
then the menu opens. Inside it, the selection stands.** This is Excel, and the product's claim is
Excel-like operability — but the reason to copy it here is narrower than the precedent. **The
commands act on the selection, so the selection has to be the thing the user can see when they
choose one.** A menu offering "Copy" over a rectangle scrolled off-screen, from a click somewhere
else entirely, is the shape of quiet wrongness this project refuses first: it would do exactly
what it said, to something the user was not looking at.

Rejected: **leaving the selection alone**, the smaller change. It buys nothing and pays in a
command whose target is invisible. Rejected: **opening only inside the selection** and letting the
browser's own menu appear outside it — safe, and reads as a component that is broken in half.

*Implementation correction, 2026-10-20 (ADR-0240 ticket 03):* the menu carries the secondary
press's existing paint descriptor, including its offsets, first row, scroll and layout. A press
can commit an edit, and the Consumer's result message can then grow and move the grid before
the browser emits `contextmenu`. Reading that later event's offsets copied a different row in
the widened WebAssembly run. The original target now travels through `PressTakenAt` and the
same validation as other presses; held events keep that descriptor too. There is no additional
message or layout measurement. A context menu event without a preceding secondary press uses
its own descriptor. This corrects the implementation of the press rule above, not the rule.

## What a command is handed: coordinates, not rows

```csharp
public sealed record ContextMenuContext<TRow>(
    TRow Row,                                  // the row clicked — inside the Window, so it exists
    ColumnInfo Column,
    IReadOnlyList<SelectionRange> Selection,   // index space (ADR-0011)
    int RowSequenceVersion,
    IReadOnlyList<GridCommand> Commands,
    Action Close);
```

The clicked cell arrives as a **row instance**, because a click is inside the Window by
construction. The selection arrives as **rectangles in index space and the version they are
written in** — the shape [ADR-0011](./0011-selection-is-rectangles-in-index-space-and-is-dropped-on-reorder.md)
already defines and `GridPasteIntent` already carries.

It does not arrive as rows, and cannot. A selection legitimately covers rows outside the Window
and rows never fetched ([ADR-0014](./0014-paste-shape-rules-and-selection-count.md)); five
thousand selected rows are five thousand identities the grid does not hold. **The Consumer does
hold them** — it owns the data (the spine's third rule), so resolving an index into a row is its
question, asked of the source it already has.

Rejected: **resolving the rows before opening the menu**, the way
[ADR-0005](./0005-copy-refuses-rather-than-truncates.md)'s copy fetches what it needs. Copy pays
that cost because the user asked for the data; here the user has asked for a *menu*, and a
right-click that fetches five thousand rows before anything appears is a fetch nobody requested.

Rejected: **handing over the rows that happen to be in the Window.** It is the cheapest and it is
the one that is quietly wrong: a command written for a five-thousand-row selection would receive
forty rows and succeed.

## The core's own commands, and the string that should not have been there

The core's commands here are the clipboard's, because the grid is the only thing that can build
that payload — the copy cap, the misalignment refusal, the Window-coverage check and the rule
that `####` never reaches the clipboard are all ADR-0005's and none of them are reimplementable
from outside.

Writing them exposed a contradiction that predates this ADR. ADR-0010 gave
`GridCommand` a `Label`, and the core fills it in — `"Sort ascending"`, `"Hide this column"` —
while [ADR-0035](./0035-paste-and-fill-respect-the-editable-declaration.md) states that **the grid
holds no UI strings** and leaves a refusal's wording to Chrome. Both cannot be true, and the
second is the one this project keeps saying.

**Decision: a command is an `Id`, an `Enabled` and an `Invoke`. The wording is Chrome's, resolved
from the `Id`.** ADR-0010's reason for core-owned commands is that two Chromes must not offer
*different items*; it says nothing about what they are called, and a label is rendering, not
meaning. The practical half matters as much: the core's built-in labels are English, and a
Consumer shipping to Japanese readers cannot presently change them. `GridCommand` loses `Label`,
and the built-in menu resolves text through the same seam a substituted Chrome does — the English
table becomes the default Chrome's, which is what "Chrome renders" already meant.

Rejected: **narrowing ADR-0035's sentence** to permit command labels while forbidding message
prose. It is defensible — a label is a closed vocabulary, a message is composed — and it leaves
translation impossible without replacing Chrome wholesale.

## Consequences

- **ADR-0010 is amended**: `GridCommand` is `(Id, Enabled, Invoke)`. Its one render site and the
  core's built-in command labels move behind the label seam.
- **ADR-0035's "the grid holds no UI strings" becomes true** rather than aspirational.
- **`CONTEXT.md` gains Context Menu**, and Command keeps the meaning ADR-0010 gave it.
- The Definition of Done gains the criteria for the trigger, the Focus move, the context's
  contents and the absence of new JavaScript.
- **A command's `Invoke` is a plain delegate, not an `EventCallback`** (ADR-0010's shape,
  unchanged). Blazor re-renders the grid that handled the click and says nothing to the Consumer's
  own component, so a command that changes the Consumer's state calls `StateHasChanged` itself —
  the ordinary obligation for a callback handed to a component, and worth stating because the
  first thing anyone writes is a command that updates a field and appears not to work.
- A Consumer command that acts on a large selection does its own resolution, and the grid's
  refusal rules do not protect it. That is the same bargain ADR-0001 makes everywhere.

## Open

- ~~Copy with headers~~ — **decided in [ADR-0005](./0005-copy-refuses-rather-than-truncates.md)**,
  which gained two sections for it: the header row is the column's `Header`, needs no new refusal
  in either orientation, reaches both formats, and **counts against the copy cap**; and a menu
  copy always takes the asynchronous clipboard route, because clicking a menu item fires no
  `copy` event. Neither is implemented.
- ~~The keyboard trigger~~ — **settled while implementing.** `ContextMenu` and `Shift+F10` join
  the key table, which is what makes the JS gate take them and suppress the browser's own menu:
  there is no `contextmenu` attribute to lean on for a key. Both spellings, because the platforms
  disagree about which exists. The menu opens at the **Focus cell's own corner**, and touches no
  selection — the Focus is inside the selection by construction, so the pointer's rule about
  collapsing onto what was clicked has nothing to decide. Escape closes it, ahead of leaving the
  grid, exactly as it already does for the column menu and the filter panel (ADR-0012's layering,
  unchanged).

  What this exposed: a key arrives through interop, so nothing renders unless the handler says so
  — the pointer's path is a Blazor DOM event and renders on its own. The first version opened the
  menu and painted nothing.

  *(What it did not settle, found on 2026-09-24: the menu opened by key could not then be used —
  DOM focus stayed on the root, and the arrows moved the Focus instead of choosing an item.
  [ADR-0039](./0039-a-popover-takes-the-keyboard-and-may-hold-popups-of-its-own.md) moves DOM
  focus into every popover when it opens and fixes the keys inside a menu.)*
- ~~The label seam's shape~~ — **settled while implementing**: a `CommandLabel` delegate on the
  component, `id → string?`, consulted by the built-in menu and falling back to a
  `BuiltInCommandLabels` table that belongs to the default Chrome rather than to the core. It is
  not a member of `IGridChrome`: a substituted Chrome already receives the ids and resolves its
  own wording, and the seam exists for the Consumer who keeps the built-in menu and wants it in
  their own language. An unknown id renders as the id — a Consumer command reaching the built-in
  menu unlabelled says what happened rather than showing a blank.

*(Added 2026-09-27: the Formula Bar and the Name Box
([ADR-0051](./0051-formula-entry-completion-point-mode-and-the-formula-bar.md)) take their
accessible names through the same `CommandLabel` seam. The core holds no English of its own there
either.)*
