# Touch is the Script Core's, every Chrome carries it, and 0.6.0 ships it whole

*Decided with the user on 2026-12-18, in the project thread "Add touch support for 0.6.0": the user made
touch the headline of 0.6.0, chose on a decision card to deliver all three products at once rather than
ExGrid first (section 3), and on a second card to put the Mantine and MUI Wrappers in the matrix beside
Built-in and MudBlazor (section 2). Sections 1, 4 and 5 restate or settle what ADR-0045 left to the
implementation. Status: **decided**. The number comes from the 0700–0709 block in
[the numbering record](../agents/numbering.md).*

This amends [ADR-0045](./0045-exgrid-is-a-desktop-grid.md) and
[ADR-0260](./0260-touch-input-reports-browser-facts-and-keeps-command-meaning-in-csharp.md) to
[ADR-0263](./0263-pivot-touch-drag-resolves-only-registered-live-targets.md), which were written on
2026-10-19, before [ADR-0370](./0370-the-whole-family-moves-to-typescript-and-blazor-only-adapts-it.md)
moved every product's core to TypeScript, and before the React Wrappers of
[ADR-0390](./0390-react-takes-two-design-system-wrappers-mantine-first-and-mui-over-the-same-chrome-slots.md) existed.

## Context

On 2026-12-18 nothing of the touch design was built beyond RT-1 (a grid that follows its box). Driven
with Chrome's touch emulation on the React DemoHost's `/editable-rows` (Pixel 7, `Input.dispatchTouchEvent`):

- a tap selected its cell through the browser's compatibility `mousedown`, and put DOM focus on the
  Keyboard Field ([ADR-0080](./0080-a-keyboard-field-holds-the-keyboard-so-an-ime-can-start-on-a-selected-cell.md)),
  a real `<input>`: on a phone that opens the software keyboard, which RT-2 forbids;
- a double tap opened the inline Cell Editor through the compatibility `dblclick`, where ADR-0045 (Q11)
  asks for the editing dialog;
- a long press did nothing in emulation; a real Android Chrome raises `contextmenu` there, so what it does
  on a phone is the browser's choice and not the grid's;
- a swipe panned natively.

## Decision

### 1. Where the touch ADRs say C#, they mean the owning product's Script Core

ADR-0260 to ADR-0263 and ADR-0045's touch sections put the browser's facts in JavaScript and the
command's meaning in C#, because C# was the core. Since ADR-0370 the core is the Script Core, in the same
browser as the bridge. The split stays, as a boundary between two modules of the Script Core, not two
runtimes:

- **The gesture recogniser** takes the pointer's facts (type, identity, position, time, end or cancel)
  and says which candidate they make: a tap, a double tap, a long press, or a pan the browser took. It
  decides no command, reads no layout and knows no cell.
- **The product's view** decides what the candidate means, over the geometry it already holds (ADR-0012's
  arithmetic), through the same commands a mouse or a key reaches, in its Input Order
  ([ADR-0240](./0240-input-to-one-product-instance-is-taken-in-one-order.md)).

Every limit of those ADRs holds as written: no per-cell listener, no cell measured, nothing on the
document beyond what ADR-0350 section 6 allows, and ADR-0263's `elementFromPoint` only during an ExPivot
touch drag. The Blazor adapters carry no touch code; a Blazor host gets touch from the Script Core it
wraps. Their "why browser-side" reasons, a circuit's round trip among them, now say why none of this
could be in .NET, and on Blazor Server no touch gesture crosses the circuit until its command does.

### 2. The matrix is four Chromes

Wherever ADR-0045 and the Definition of Done's section 34 say "Built-in and MudBlazor" or "both Chromes",
read **Built-in, MudBlazor, Mantine and MUI**. The editing dialog, the Selection's actions, the column
operations' surfaces and ExPivot's Field List surface are drawn by each, through the Chrome slots they
already fill (ADR-0390, [ADR-0410](./0410-a-blazor-adapter-fills-a-slot-by-moving-its-razor-into-it-and-the-script-wires-the-controls.md)).
The hosting models are the React host and both Blazor hosts.

### 3. 0.6.0 ships touch whole

The user chose all three products in one release. 0.6.0 is the release that claims mobile support, and
it is cut only once RT-1 to RT-18 pass and the real-device record of RT-18 holds. Until then each
pull request says exactly what it delivers, and no page says the family supports phones (the ticket's
rule stands). The work lands in this order, each step on what the last left: ExGrid's base (tap, long
press, the menu's Copy and Paste); the Selection Handle and the editing dialog; column operations,
ExSheet's Fill and reference selection; ExPivot's Field List; the real-device record and the Docs Site.

### 4. A tap does not raise the software keyboard

A Keyboard Field focused by a touch carries `inputmode="none"`, so the browser opens no software
keyboard for it, and a hardware keyboard on a tablet still types into it. An actual mouse press or a
touch that opens an edit (ADR-0261) takes the attribute off. Nothing else about the field changes: it
keeps DOM focus, its name (ADR-0620) and an IME's start from a hardware keyboard (ADR-0080).

### 5. The menu pastes, and the user's copy-and-paste is a path of its own

The user asked for the clipboard's path by touch to be treated as a first-class flow: copy in the grid,
paste in another app, and back. A phone has no Ctrl+C or Ctrl+V, so the Context Menu, opened by a long
press or its visible entry point, is the path:

- **Copy** is the command it already is: the asynchronous route a menu's copy takes
  ([ADR-0005](./0005-copy-refuses-rather-than-truncates.md)), with every refusal it has.
- **Paste** joins the core's commands (`gridCommandIds.paste`), on every grid that edits, in every menu,
  desktop too, as Excel's has it. It reads the clipboard with `navigator.clipboard.read()` in the tap that
  chose it, and pastes what it read under ADR-0014's shape rules, as Ctrl+V does. A clipboard the browser
  refuses to read (a permission denied, the iOS paste callout dismissed) is a paste refused as
  `unreadable`, said as every refusal is; nothing is pasted from a guess.

What iOS Safari and Android Chrome show the user before a read (a callout, a permission prompt) is the
browser's and is recorded on the real devices; it is not imitated.

### 6. Implementation parameters

ADR-0045 left the numbers to the implementation, to be documented and tested. They are:

| Parameter | Value | Why |
|---|---|---|
| Movement that ends a tap or a long-press candidate | 10 CSS px from the press | the order of the browser's own touch slop; a pan the browser takes cancels the pointer earlier anyway |
| Long press | 500 ms held without that movement | Android's long-press timeout; the timer is started by the press, in the browser, never by a round trip |
| Double tap | a second tap within 350 ms, within 24 CSS px of the first | close to the platforms' double-tap windows; `touch-action: manipulation` on the rows keeps pan and pinch and gives up the browser's double-tap zoom, which would otherwise take the gesture |

A cancelled candidate does nothing when its timer runs out (ADR-0045: "the timer alone must not make a
cancelled gesture act").

## Consequences

- ADR-0045, ADR-0260 to ADR-0263 and section 34 carry a dated note pointing here; their text is not
  rewritten.
- The Context Menu has a Paste item on every grid that edits, also for a mouse.
- RT-13's "MudBlazor uses its dialog infrastructure" extends to Mantine's and MUI's own.
