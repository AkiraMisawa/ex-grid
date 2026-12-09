# Validation is a Consumer verdict; the grid enforces it only at the editor

The grid gains cell validation without gaining a judgement of its own. A Column may carry a
Consumer-written validate function; at the moment of committing, the grid asks it for an
**Edit Verdict** — **Accept / Flag / Reject** — and enforces the verb without knowing the
reason. [ADR-0007](./0007-edits-are-an-overlay-owned-by-the-consumer.md)'s line is untouched:
the grid still applies nothing and holds no committed value. What is new is *scheduling* —
the Consumer's judgement runs at the one moment a veto is still possible, while the editor
is open.

## The seam: a verdict per Column, not a rulebook in the grid

```csharp
// on GridColumn<TRow>
public Func<TRow, string, EditVerdict>? Validate { get; init; }

// EditVerdict: Accept | Flag(string message) | Reject(string message)
```

- The delegate receives **the current row instance and the committed text**, so in-row
  correlation ("the break date must precede maturity") is expressible — the row carries the
  other values. This is the same shape as the value accessor: a Column holding a Consumer
  function is established practice, and executing one is not the grid judging.
- **The grid learns only the verb.** Which failures Reject and which Flag is the Consumer's
  convention, not a classification the grid enforces. The intended split — and the reference
  implementation's — is: **an unparseable text Rejects; a parseable value a rule dislikes
  Flags.** A typed Row Model has nowhere to put `abc` committed to a date column
  (accepting it would oblige the Overlay to hold raw text instead of typed values; Excel
  gets away with accept-everything only because its cells are variants), while a date the
  business dislikes fits the model and can be applied wearing its error.
- The verdict runs synchronously on the commit path, so it must be cheap. Anything that
  needs a round trip — uniqueness against a server — is Flag-tier by construction: it
  reports after the fact through the display channels below.

Rejected: **one grid-level delegate** `(row, column, text) → verdict`. It centralises the
rules but turns every per-column definition into one switch, and the Column already owns the
per-column knowledge (type, accessor, format). Rejected: **a veto-only `CanCommit` hook**
returning `bool` — it saves one concept but loses the message, which then needs a second
channel anyway.

## Reject: the editor holds

Every commit gesture stops — Enter, Tab, the Overwrite arrows, click-away. The editor stays
open with the focus in it and the error shown; **Escape remains the only way out without
applying.** This is Excel's *Stop* style, and the product claims Excel-like operability.

- **A rejected press does not keep its own meaning.** [ADR-0010](./0010-chrome-seams-column-menu-editor-loading.md)'s
  click-away rule lets the dismissing press still select or sort; under a Reject it must
  not, or the selection walks away from an editor that is still standing — exactly the
  stale-editor failure that rule was written to prevent. ADR-0010 is amended accordingly.
- **Chrome still cannot veto.** `CellEditorContext` gains `string? Error` so the editor can
  paint `aria-invalid` and its own border, but `Commit` stays argument-less and the decision
  to hold is the core's — *Chrome renders and calls back; the core decides meaning*.
- The message is shown by the same popover machinery as a flagged cell (below), anchored to
  the editor's box — the shape [ADR-0028](./0028-geometry-is-resolved-once-density-is-only-a-preset.md)
  already sketched.

**A Reject is announced.** The verdict's message is relayed into the root's existing live region
([ADR-0033](./0033-the-accessibility-surface-is-owned-by-the-root-not-by-cells.md)) — `polite`,
one region, no second writer of sentences: the text is the Consumer's and the grid passes it
through. Without it a rejected commit is, for a user who cannot see the border and the popover, a
key that did nothing. The editor also carries `aria-invalid` and is described by the popover, but
that is read when the field is read, not at the moment the user is refused.

Rejected: **click-away as an implicit Escape** (keyboard gestures hold, a stray click
abandons). Gentler, but a slipped click then discards input silently — the quiet loss the
first principle exists to forbid.

## Flag: applied, wearing its mark

A Flag verdict raises the Edit Intent **unchanged** — the flag does not travel in the
intent, just as Cell State does not travel through the Window (ADR-0007). The Consumer
(typically the bundled ruleset below) applies the value and answers `CellState.Error` plus a
message through the display channels. The screen then shows the value the user actually
entered, marked as wrong — loudly wrong, never quietly.

## The message travels the Cell Metadata road

The error text is **asked for on demand**, by (row, column), only at the moment the popover
opens:

```csharp
[Parameter] public Func<TRow, GridColumn<TRow>, string?>? CellMessageOf { get; set; }
```

- `CellStateOf` is consulted every render for every cell, so it stays a cheap enum; the
  message — read for at most one cell at a time — is a separate, lazy question. This is
  Cell Metadata's idiom verbatim: *not stored on the cell; asked for by (row, column)*.
- **The popover opens after 300 ms of stillness, on Focus and on hover alike** — a constant of
  its own, `PopoverDelay`, and deliberately not ADR-0004's 150 ms `SettleDelay`. The two measure
  different things: the settle measures **stillness**, to protect a frame budget and a live
  region, while this one estimates **the intent to read** — is the user looking at that cell, or
  passing over it? Sharing the number would tie a UX judgement to a performance one, and tuning
  either would silently move the other. Hover takes the same delay for the same reason it exists
  at all: a pointer crossing a column of flagged cells is passing over them, and a popover that
  fires on arrival flashes its way across the screen. A *stopped* pointer has shown intent; a
  moving one has not.

  Keyboard reachability is the point of the Focus trigger — this design makes the keyboard a
  first-class citizen, and an error only a mouse can read would not be. It never shows
  permanently: the paint is the standing display, and forty popovers
  after a bulk paste would bury the screen.
  *(Found while implementing, and **since resolved**: the hover half collides with a decision
  already taken. A hover that knows which cell it is over needs a pointer-move handler, and cells
  are `pointer-events: none` so the Viewport is the only target — one interop call per move, which
  on a Blazor Server circuit is a wire round trip per frame. That was not a prediction: the grid
  already refused it, in a test named `The_grid_does_not_listen_for_moves_until_a_drag_begins`
  whose comment gives the same reason. Two ways out were rejected — paying it, which that test
  forbids, and a handler on flagged cells only, which needs those cells to take the pointer and so
  breaks selection and drag on exactly the cells a user most wants to click, besides putting a
  delegate into the row's parameters against
  [ADR-0003](./0003-cells-are-plain-markup-by-default-not-components.md)'s memoisation. **The way
  taken is [ADR-0021](./0021-javascript-is-allowlisted-not-minimised.md)'s fifth allowlist entry**:
  JavaScript hears the moves and reports only the stillness, so C# is called once per pause — the
  same cost profile as the Focus trigger. Both triggers are built; ED-17b and ED-17c state them.)*

- **A validation message is Cell State plus a popover, never an element in the row**
  ([ADR-0013](./0013-fixed-row-height.md)) — the row's height does not move. The popover is
  rendered through a Chrome seam, like the filter panel; the core decides when it opens and
  closes and supplies the text.

Rejected: **widening `CellStateOf` to `(state, message)`** — one seam instead of two, but
every cell pays message-construction cost on every render for text almost never read, and it
breaks every existing `CellStateOf`. Rejected: **a pushed error dictionary** keyed by row
identity — the grid does not know identities outside the Window, and push is the wrong
direction for a vocabulary that is otherwise entirely pull.

## Row-wide rules live with the Consumer — implementation bundled

A rule spanning the row ("start before end") is evaluated against the row **after the edit
is applied** — a row that, at commit time, exists nowhere the grid can see, because applying
is the Consumer's (ADR-0007) and the grid cannot compose a hypothetical. So row rules are
**Flag-only by construction**, and they live on the Consumer side, in a **bundled ruleset
helper**: ownership and driving the Consumer's, implementation shipped with the library —
the same reasoning as the undo stack (ADR-0007) and `GridSource`
([ADR-0001](./0001-consumer-pushes-the-window-grid-does-not-fetch.md)). The helper bundles
the column rules and row rules, evaluates on apply, and answers `CellStateOf` and
`CellMessageOf`, so one implementation runs whether a change arrived by single edit, by
paste, or by program code — the single-implementation principle from ADR-0007 again.

A `DataAnnotations` / `EditContext` bridge is a thin Consumer-side adapter over `Validate`
and the ruleset — `Validator.TryValidateProperty` wrapped in a delegate. It adds no
dependency to the core and the core never references it.

Rejected: **a `RowValidate` seam on the grid**, symmetric with `Validate`. Flag-only means
the grid would gain nothing but a seam — plus the evaluation timing and cost, which on the
Consumer side resolve naturally to "when the Overlay is applied".

## A clipboard paste is never rejected on value

The shape refusals of [ADR-0014](./0014-paste-shape-rules-and-selection-count.md) are
unchanged, and the grid raises the paste intent **without consulting any verdict function**:
a veto is a property of an open editor, and during a clipboard paste none is open. Excel
behaves the same way — paste goes through data validation and the invalid cells are circled
afterwards.

*(The heading said "a paste" until [ADR-0035](./0035-paste-and-fill-respect-the-editable-declaration.md)
made a Ctrl+Enter fill a 1×1 paste. The word had to narrow: the rationale above is about the
clipboard, and it does not reach a fill — see the next section.)*

## ...but a fill is a commit, and is judged

A fill would sit on the wrong side of that rule by construction, and must not. The reason the
clipboard is exempt is that a veto belongs to an open editor and during a paste none is open.
**During a fill one is.** The value is a single value the user typed a moment ago, in an editor
still standing — the very moment this ADR chose to ask.

Left unjudged, the gate would point the wrong way: `abc` typed into a date column and committed
with Enter Rejects and reaches one cell, while the same keystrokes with Ctrl+Enter would reach
three hundred cells unexamined. The wider operation would carry the weaker gate.

- **The verdict runs once**, against the row the editor was opened on, with the text the editor
  holds. It cannot run per row: a fill's target legitimately covers rows outside the Window and
  rows not yet fetched (ADR-0014), so for most of them there is no row instance to pass.
- **That representative evaluation is sound for the only tier that can stop a fill.** The
  intended split above makes Reject the unparseable-text tier, and unparseable does not depend
  on the row — `abc` is not a date anywhere. Row-dependent judgements are Flag-tier, evaluated
  after apply, per row, by the Consumer's ruleset, exactly as for a clipboard paste. The split
  stays the Consumer's convention rather than something the grid enforces; a Consumer that
  Rejects on a row-dependent rule gets one row's answer applied to the whole fill, which is its
  own choice to make.
- **A Reject holds the editor and raises nothing** — no paste intent, no cell written — the same
  hold as any other commit gesture (ED-15).
- **The Refusal is asked first, the verdict second.** A Refusal judges the operation and never
  the value, so if the operation is refused there is nothing to ask about the value; the
  editability refusal keeps its place at the head of the order (ADR-0035).

Rejected: **leaving the fill unjudged**, the literal reading of the previous section. It is
defensible only while a fill is thought of as a paste, and a fill is a commit that happens to be
expressed as one.

Rejected: **downgrading a Reject to a Flag for a fill**. It dodges the representative-row
question, but a Reject means the text cannot be a value at all; applying it anyway would oblige
the Overlay to hold raw text, which is the thing the Reject tier exists to prevent.

The bundled helper's default for a payload with unappliable cells is **partial apply plus
Flag**: every cell that parses is applied; a cell that does not keeps its old value, is
painted `Error`, and its message carries the text that could not be applied ("could not
apply 'N/A'"). Fixing three cells by hand beats fixing the source and re-pasting three
hundred.

Rejected: **all-or-nothing**, the symmetry with
[ADR-0005](./0005-copy-refuses-rather-than-truncates.md)'s copy refusal. The symmetry is
false: a partial *copy* is quietly wrong — the loss is invisible at the destination — while
a partially applied paste is **loudly** wrong on the screen the user is looking at, which is
what the first principle actually demands.

## Reject is not Refusal

The line falls on **what is being judged**. A **Refusal** is the grid's own "no", raised on the
**operation** — its target, its shape, its size: caps, misalignment, a paste shape, a target
covering a column that is not Editable. It never looks at the value being written. A **Reject**
judges **the value**, and is the Consumer's *wrong*, relayed and enforced by the grid. Keeping
the words apart keeps Definition of Done ERR-1 — every refusal names which rule it is — worth
stating.

The axis is not decorative: it decides behaviour. A Reject holds the editor and stops *every*
commit gesture, because the value is what is wrong and the editor is where a value is corrected.
A Refusal stops only the operation it named — so a fill refused for covering a non-editable
column holds the editor too, but leaves the single-cell Enter alone
([ADR-0035](./0035-paste-and-fill-respect-the-editable-declaration.md)).

*(This section replaced an earlier one that drew the line as the grid's own structural* cannot
*against the Consumer's* wrong. *ADR-0035 broke that reading by adding a refusal that enforces a
Consumer's declaration — `Editable` — and is, in its own words, a "may not" where the others were
a "cannot". Who is judging no longer separates the two; what is judged still does.)*

## After the intent: the Consumer may refuse an edit *(2026-10-07)*

*(Decided with the user with [ADR-0142](./0142-a-write-lands-as-the-user-entered-it-and-a-change-under-the-editor-is-told.md)'s rewrite.)*

- **`GridEditIntent.Refuse(message)`, called before the `OnEdit` handler completes, holds the editor as a
  Reject does.** The text typed stays, and the message is shown at the editor and in the root's live
  region.
- **The verdict judges before the intent; `Refuse` answers after it**, against whatever the Consumer
  holds as the newest version: a reducer, a server.
- **In this ADR's words it is neither a Refusal nor a Reject.** A Refusal is the grid's own, and a Reject
  is asked before the intent. It is the Consumer declining the intent, as `GridPasteIntent.Refuse()` and
  `GridFillIntent.Refuse()` already let it ([ADR-0050](./0050-what-exsheet-asks-of-exgrids-core.md),
  item 3).
- **The Edit Intent now carries the text the editor saw when it opened, and the text the commit
  replaced.** When the two differ, the grid raises an Overwrite Notice, and the commit still lands
  (ADR-0142).

*(2026-10-26: [ADR-0380](./0380-a-verdict-or-a-refusal-may-be-answered-later-and-the-next-input-waits-for-it.md)
lets a verdict be a promise. The commit is then pending: the editor stands, and the input behind it waits
for the answer. A Reject on a domain invariant is legitimate. The grid still composes no hypothetical row,
but the Consumer composes the object inside its verdict, from the row and the text it receives. So "row rules
are Flag-only by construction" above holds for the bundled ruleset's row rules, which run after apply. It no
longer holds for a verdict. Nor does the "row-dependent judgements are Flag-tier" convention, which rested on
the verdict having to be immediate. One consequence for a fill: the verdict's single answer was sound only
while a Reject could not depend on the row. A domain verdict's Accept covers the editor's row alone, and the
fill's other rows are judged in `onPaste` (ADR-0380 section 4).
[ADR-0381](./0381-a-rule-over-the-whole-collection-is-judged-after-apply-and-refused-at-the-consumers-save.md)
adds rules over the whole collection. They are Flag-tier and judged after apply, because the way to a
valid collection often passes through invalid ones. They are refused at the Consumer's own save, never at
the editor.)*

## A message's box says whether it is an error's *(2026-12-08)*

*(Asked for by the user in issue #579, found in a Consumer whose description of a changed value was read as an
error.)*

**What was wrong.** The message's box took its text and its line from the error token whatever it said. That was
right while the only sentences were a Flag's and a Reject's. But `cellMessage` is asked about any cell, and a
Consumer also uses it to describe one that is in no error: what a Modified cell's value was before, or which draft
changed it. [ADR-0490](./0490-a-cells-fill-may-be-split-diagonally-between-two-colours.md) tells a Consumer to say
what its colours mean there. Such a sentence was painted exactly as a Reject is, and a reader took it for one. That
is quietly wrong in the direction this component most forbids: it cries error over a value that has none.

- **The box is an error's in two cases, and only then:** the message an editor is held with (a Reject, a refusal or
  `Refuse`), whatever its cell wears; and the message of a cell whose Cell State is Error. Every other message, of a
  Stale, a Missing, a Modified or a Normal cell, is a description: the header's text on the header's ground, inside
  a thin line of that text's colour.
- **The core decides which, from the Cell State the cell wears.** As it paints the message it asks `cellState`
  about that cell, the lookup a painted cell is asked with (ADR-0006), and marks an error's box with the internal
  class `ex-message-error`. A new lookup redraws the box as it repaints the cell. A grid that answers no Cell State
  has no cell in Error, so its messages describe. The Consumer is asked nothing new, and on Blazor nothing new
  crosses: a row comes with its states.
- **Two Visual Tokens carry the description's look**, `--ex-message-color` and `--ex-message-outline`
  ([ADR-0029](./0029-the-presentation-surface-is-a-short-list-of-classes-and-tokens.md)). An error's box keeps
  `--ex-state-error-color`, the colour its cell is painted in. Under forced colours an error's message is in
  `LinkText`, as an Error cell is.
- **The Chrome's `cellMessage` slot is handed the cell's state**, `cellState`, beside `editorError`, so contents
  that paint the sentence themselves tell the two apart the way the core's box does.
- **A Consumer sees one change:** a message on a cell it does not answer `error` for is no longer red. A Consumer
  that flags a cell answers `error` for it, as the bundled ruleset does and as "Cell State plus a popover" above
  already says.

Rejected: **a colour per state**, the message of a Stale cell in the stale colour and so on. Missing has a ground
and no text colour, and Modified's token is a mark's colour that nothing holds to a text's contrast. The state is
already on the cell. What the box owes the reader is narrower: not to say error where there is none, and to say it
where there is.

Rejected: **a kind the Consumer answers with the sentence**, `cellMessage` answering `{ text, kind }`. It is a
second answer about the same cell that can disagree with the first, an Error cell with a calm message, and every
existing `cellMessage` would have to change. The Cell State is the one place a Consumer says a cell is wrong.

Rejected: **the Wrappers' own border colours for the description's line.** They were tried and read in the dark
scheme: Mantine's default border is `#424242` on a body of `#242424`, and MUI's divider is white at 12%. Either is
too faint to edge a box that stands over other cells. The default line is the text's colour at 45%, and the text is
the header's, which every Wrapper already maps. So no Wrapper maps either token.

## A message follows the row at its cell *(2026-12-09)*

*(Issue #587, found in a Consumer whose browser test read a cell's message and failed about one run in three. The
user asked for the fix; the rule below is how it was made, and goes beyond what the issue proposed in the three
places marked.)*

**What was wrong.** A message named the row it was asked about. When the rows were read again and the row at its
cell was another object, the paint took the message away, and rightly: the sentence was about a row that had gone.
But nothing asked about the cell again, so the message stayed gone until the Focus moved, although the Focus still
stood on the cell and the row now there had the same thing to say. Whether a user or a script saw the message then
depended on when a read landed. Before the delay had run, the message opened on the new row and stayed. After it,
the message opened and went a moment later. A live source reads its rows several times a second, so on such a grid
no message could be read at all. That breaks the spine's sixth rule.

- **A cell is settled on** once the Focus has stood on it for the delay or the pointer has come to rest on it. It
  stays settled on until what ended a message before ends it: the Focus moves, the pointer rests on another cell or
  leaves the grid, an edit opens, the Chrome's contents close the message, or the Consumer stops asking. One cell is
  settled on at a time, as one message was shown at a time.
- **While a cell is settled on, its message is the one of the row and the column now at it.** When either is another
  than the one last asked about, the cell is asked again, and what it answers replaces what stood: the same
  sentence, another, or none. The sentence about the row that went is never painted under the row that came.
- **It is asked again at once, not after the delay.** *(The issue proposed scheduling the ask as a Focus move does.)*
  The delay estimates the intent to read, and the Focus or the pointer has already shown it. Waiting again would
  take the message away for 300 ms at every read, which on a live grid is a message that blinks.
- **A cell that had nothing to say is asked again too.** *(Beyond the issue.)* A cell flagged by a read that lands
  after the delay would otherwise say nothing until the Focus moved away and back, which is the same dependence on
  timing from the other side. So is a message that went because one read's row had nothing to say and never came
  back with the next.
- **A message the pointer opened follows its cell as the Focus's does.** *(The issue left it dropped.)* A pointer at
  rest on a live grid meets the same reads, and a script that hovers a cell and reads its message met the same race.
- **A cell settled on before its row was in hand is asked once the row is.** A Focus placed by a Consumer far from
  the rows in hand used to be asked nothing, when the delay ran before the rows came.
- **The Consumer is asked once for each row or column that comes to stand at the cell**, in the pass that paints it
  and before its paint, so a message that says the same is not taken down and put back: the Chrome's contents stay
  mounted while the sentence and the Cell State are the same. It is still never asked per cell or per render
  (ED-17). An answer that comes later (ADR-0380 section 5) leaves no message until it comes, and the grid is not
  settled until then: on Blazor, where every answer crosses to .NET, the message of a row that changed is away for
  that crossing.
- **A Consumer sees two changes.** A message stays under a Focus or a pointer that did not move, and one can open
  under them when a read flags their cell. And `cellMessage` is called once more for each read that hands the row
  at that one cell back as another object.

Rejected: **keeping the sentence that stood until the new answer comes**, so that a message answered later never
blinks. For the length of the answer it would stand under a row it was not asked about, and where the rows were
replaced whole that is another trade's sentence. It is the defect the paint's check exists to prevent.

Rejected: **asking only where the row's Row Key is the same.** The grid does not always know a Row Key, and the
question "what does the cell under the Focus say" does not depend on one: a Focus that stands is on a cell, and a
cell says what its row says.

Rejected: **following only a message that stands**, as the issue proposed. It leaves the two cases above that
depend on timing as much as the one reported.

## Consequences

- `CONTEXT.md` gains **Edit Verdict**.
- ADR-0010 is amended twice: the shipped `CellEditorContext` (already narrowed to text-only
  during wiring) gains `Error`, and the click-away rule gains its Reject exception.
- The Definition of Done gains ED-14…ED-18, and ED-12 gains the Reject clause. Until the
  verdict seam, the message channel, the popover and the bundled ruleset are built, those
  criteria stand failing — that is the intended state of an accepted, unimplemented
  decision.
- The Overwrite flow acquires its one interruption: continuous entry stops only on a value
  that could not be a value at all. That is the trade this ADR makes, with Excel as the
  precedent that users already navigate it.
