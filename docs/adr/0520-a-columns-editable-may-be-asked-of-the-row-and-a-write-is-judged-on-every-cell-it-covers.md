# A column's Editable may be asked of the row, and a write is judged on every cell it covers

*Decided with the user on 2026-12-10 for issue #573, in the project thread "Make cells read-only per row".
The user was asked to choose between three shapes on a decision card (the exchange was in Japanese; it is
given here in English): the column's `editable` taking a function of the row, with every write judged on
the cells it covers; the same declaration gating the Cell Editor only; and a resolver on the grid beside
`cellState`. The user chose the first, which was the one recommended. What the order of the refusals is,
how a row beyond the Window is asked, and what the new reasons are named are this ADR's own, inside that
frame; they are stated in the pull request.*

This amends [ADR-0035](./0035-paste-and-fill-respect-the-editable-declaration.md) (what Editable is
declared of, and what a write is judged on),
[ADR-0010](./0010-chrome-seams-column-menu-editor-loading.md) and
[ADR-0080](./0080-a-keyboard-field-holds-the-keyboard-so-an-ime-can-start-on-a-selected-cell.md) (where the Cell Editor opens and
where the Keyboard Field is read-only), [ADR-0054](./0054-delete-raises-a-clear-intent-not-a-paste-of-nothing.md)
(Delete's gate), [ADR-0050](./0050-what-exsheet-asks-of-exgrids-core.md) item 5 (the Fill Handle's gate) and
[ADR-0332](./0332-find-reaches-every-product-replace-is-a-write-asked-of-the-consumer-and-the-matches-in-view-are-marked.md) sections 2 and 3 (what a Replace
may write).

## Context

`GridColumn.editable` is one answer for a whole column. Whether a cell takes a write can depend on its
row, and a Consumer had no way to say so before the write was attempted.

The Consumer that met it (issue #573, on 0.3.0) shows blank rows below its records, so that a new record
is typed in place. A blank row takes typing in one column only, the one that says what kind of record to
make; that column takes typing on a blank row and never on a record. Both halves were built the only way
the grid offered: the columns declared `editable`, and every commit the Consumer did not want refused
with `intent.refuse(message)`. The refusal is right
([ADR-0034](./0034-validation-is-a-consumer-verdict-enforced-only-at-the-editor.md): the Consumer judges,
and the editor holds), but the user learns that a cell takes nothing only after typing into it. The Cell
Editor opened on a cell that was never going to take the text.

A paste had the same gap from the other side. ADR-0035 made the declaration hold on every path a write
takes, and it could, because a column is something the grid can judge without a row. A Consumer whose
rule is by the row could only refuse the paste after it was raised, with no words of the grid's to say
which cell was the reason.

## Decision

### 1. `editable` is true, false, or a function of the row

```ts
// on GridColumn<Row>
readonly editable?: boolean | ((row: Row) => boolean);
```

```csharp
// on GridColumn<TRow>, a column declared editable: true
public Func<TRow, bool>? EditableWhen { get; init; }
```

**A cell is Editable where its column is and, where the column asks the row, its row answers yes.** A
column that asks the row is an Editable column: some cell of it may take a write, so the grid claims the
write keys and holds the keyboard as it does for any Editable column. The answer narrows the column's
declaration to the rows it holds for; it never widens it.

- **The function reads the row and nothing else.** A row is immutable and its identity is the change
  signal ([ADR-0003](./0003-cells-are-plain-markup-by-default-not-components.md)): a row whose answer
  changes is a new row. The Script Core asks whenever it needs the answer and keeps none. Blazor's ExGrid
  asks once for each row it sends (section 6), which is the same thing only under this rule.
- **It answers `true` or `false`.** Anything else throws where it is asked, naming the column. A missing
  answer read as "no" would close a cell quietly, and one read as "yes" would open it.
- **C# takes a second member, not a union.** `Editable` stays a `bool`; `EditableWhen` is set on a column
  declared `editable: true`, and on any other column it throws where the column is made: a column that
  takes no write has no row to ask.
- **A Mark Column, an Action Column and a Template Column** refuse the function as they refuse `true`.

Rejected: **a resolver on the grid**, `cellEditable(row, column)` beside `cellState`. ADR-0034 weighed the
same choice for the verdict and kept it on the Column, which already owns what is known per column: one
grid-level function turns every column's rule into a branch of one switch. `cellState` and `cellMessage`
are on the grid because they are painted for every cell of every column; Editable is a declaration of
the column, and its row rule belongs beside it. Rejected: **a second member in TypeScript too**
(`editableWhen`). Two members can disagree, and the union cannot.

### 2. The Cell Editor does not open on a cell that is not Editable

Such a cell behaves as a cell of a column that is not Editable does, on every way in:

- A printable key, F2, Backspace and a double click open nothing. The double click is the Consumer's to
  hear (`onCellDoubleClick`), as it is on any cell that does not edit.
- The Keyboard Field is read-only over it, so an IME stays off (ADR-0080), and the Formula Bar's text is
  read-only while the Focus is on it (ADR-0051).
- **It is asked again at the commit**, of the row the commit lands on, as the column's declaration is
  (ADR-0035): live data may hand over another version of the row while the editor stands. Where the row
  now answers no, the edit is discarded with a reason of its own, `cellNoLongerEditable`, and no Edit
  Intent is raised. It is not `columnNoLongerEditable`: the column still takes writes, and a Consumer
  that tells its user why should be able to say which.

Nothing is painted for it. A cell that is not Editable looks as a cell of a display-only column looks;
a Consumer that wants it to look different answers a Cell State or an appearance for it, as for any other
meaning the grid does not know.

### 3. A write that covers a cell that is not Editable is refused whole

A paste, a Ctrl+Enter fill, Ctrl+D and Ctrl+R, Delete and the Fill Handle go through one more test of the
one gate. **A target that covers even one cell whose row answers no is refused whole**, with a reason of
its own, `targetCellNotEditable`. The refusal's words name the cell: the column's header and the row's
number in the current order, the first such cell reading the target range by range, row by row.

Every reason ADR-0035 gave for refusing the whole target holds cell for cell. A paste applied to the
cells that take it writes fewer cells than the status line counts and says nowhere which were dropped,
and a `PastePlan` that skips cells is the per-cell list ADR-0014 forbids.

**The order of the tests** is the declaration first, as before, and the row last:

```
EmptySelection  →  TargetNotEditable (a column)  →  the shape rules  →  TargetCellNotEditable (a cell)
```

The row is asked after the shape rules because only a plan names the cells a write would land in. A
paste into one cell where a paste may spill lands on a block the Selection does not show; Ctrl+D writes a
range without its first row, whose cells may well be ones that take no write. Judging the Selection
instead would refuse a fill for a cell it only reads. And a row beyond the Window has to be asked for
(section 4): a write the shape rules refuse anyway asks for nothing.

The price is named. ADR-0035 put the column first because a shape refusal's advice, "select a range of
the copied block's shape", sends the user back to a target that will be refused again. That can now
happen once for a cell: the user reselects, and is then told about the cell. It was weighed against
asking a source for rows on behalf of a paste that cannot land, and against a refusal for a cell the
write would never have touched.

**The fill keys judge their target, not their source** (ADR-0035): for Ctrl+R the column filled from may
hold cells that take no write. **No verdict runs** where none ran before.

Rejected: **applying the write to the cells that take it**, which is what AG Grid does. ADR-0035 rejected
it for columns, and the reasons do not change with the grain. Rejected: **gating the Cell Editor only**,
and leaving a paste to the Consumer's `refuse()`. It is the defect ADR-0035 was written for, one grain
finer: the declaration holding on the path the user can see and failing on the one they cannot.

### 4. A row beyond the Window is asked of the source, and the write waits for it

A target legitimately covers rows the grid does not hold (ADR-0014), and the function needs a row.

- **A target wholly in columns that do not ask the row asks nothing.** A whole-column paste into such a
  column stays one rectangle judged without a row, as before.
- **Rows the Window holds are judged at once**, in the gesture's own handler.
- **The other rows are asked of the source**, with `rows()`, the way a copy reaches past the Window
  ([ADR-0005](./0005-copy-refuses-rather-than-truncates.md)). Until they arrive the write is pending as
  a paste answered later is ([ADR-0380](./0380-a-verdict-or-a-refusal-may-be-answered-later-and-the-next-input-waits-for-it.md)
  section 3): the root carries the stamp, every input made meanwhile waits and is taken in its order
  against what the answer left, and Escape cancels the write aloud. The outcome does not depend on how
  long the source takes (the spine's sixth rule).
- **A cap, on what cannot be executed.** The cells to judge are the target's cells in the columns that
  ask. More of them than one copy carries (the copy's cell cap) refuses the write as `tooLarge`, whose
  words already say what to do: use a smaller block.
- **Rows that cannot be had refuse the write** as `targetRowsUnavailable`: an answer shorter than the
  rows asked for, an answer that failed, or columns that moved while it was out. An order that moved
  meanwhile refuses it as `orderMoved`, and a source replaced as `sourceChanged`, as they refuse any
  write aimed before them (ADR-0011, ADR-0142).

Rejected: **judging only the rows in hand and raising the intent for the rest.** The same paste would be
refused or raised by where the user had scrolled, and a Consumer that tested with a few rows would rely on
a gate that is not there on a long table. Rejected: **refusing any target that reaches past the Window**
in such a column. It is safe, and it too depends on where the user scrolled.

The grid's gate is still not a permission system (ADR-0035): the Consumer applies the intent and remains
the last word.

### 5. A Replace asks the row too

- **Replace** writes one cell the Window holds: a match in a cell that is not Editable is refused and
  named in the panel, as a match in a column that is not Editable is.
- **Replace All** is performed by the Consumer (ADR-0332 section 3), so the test is the Consumer's to run,
  and the request says that it is owed: `rowEditableColumns` names the columns among `editableColumns`
  that ask the row. The reference Replace All takes the answer: `GridSource.from`'s `replace` takes the
  columns it is read from (in C#, `InMemoryGridSource.Replace` takes them, and `GridReplace.Plan` a
  function of the row and the column's name). **A match in such a column with no
  answer given throws**: writing it would ignore the declaration, and refusing it would say a cell
  cannot be edited that perhaps can. A match whose row answers no refuses the whole Replace All and is
  named with the others.
- The panel says of such a cell that "this cell cannot be edited", by an id of its own
  (`find-cell-not-editable`). A match in a column that takes no write is still said as the column, in
  the words it had.

### 6. Blazor's ExGrid carries the answers with the rows

Nothing per cell crosses to .NET (CLAUDE.md's second rule), so .NET is not asked as the user types. A
column that declares `EditableWhen` is told to the bridge as asking the row, and **each row .NET sends
carries the answer of every such column**, as it carries its Cell States
([ADR-0440](./0440-over-the-script-core-what-a-grid-paints-comes-with-each-row-and-what-the-consumer-answers-later-is-asked-in-its-turn.md)).
Rows asked for past the Window arrive the same way, so section 4 holds across a circuit with no call of
its own.

## Consequences

- `ResolvedColumn.editable` keeps its meaning, a column some cell of which may take a write, and
  `ResolvedColumn.editableOf` is the row's answer where the column asks.
- `PasteRefusalReason` gains `targetCellNotEditable` and `targetRowsUnavailable`, and `EditDiscardReason`
  gains `cellNoLongerEditable`, in both languages. The built-in Chrome words the two refusals
  ([ADR-0203](./0203-a-refusal-is-worded-by-the-built-in-chrome-unless-someone-else-words-it.md)); a
  Consumer's words for the first may hold `{column}` and `{row}`.
- `GridReplaceRequest` gains `rowEditableColumns`. A Consumer that answers a Replace All by hand, for a
  source of its own, reads it; one that never declares the function sees it empty.
- **A paste into a column that asks the row may read rows from the source**, up to the copy's cap. A
  remote source is asked for them as it is for a copy. It is the cost of a rule only a row can answer,
  and it is paid only by a grid that declares one.
- **A refusal for a cell does not carry the cell in `onRefused`**, as a refusal for a column does not
  carry the column: the words name it. A Consumer that silences the words and says its own has the
  reason only. Left as it is for the column, and to be decided for both together.
- The Definition of Done gains ED-40 to ED-42 and CP-34 to CP-36.
- The glossary's **Editable** says it of a cell.
