# The Cell Editor's field is named by its cell and described by its mode

*Asked for by the user on 2026-12-14, in the project thread "Build accessibility evidence set": the
user approved the accessibility evidence set the research of 2026-12-10 ranked third (the Cell Editor's
ARIA contract, forced colours in ExChart and the MudBlazor Wrappers, a path without dragging for a
column's width and order, then a self-assessed conformance report). The contract below is this ADR's
own, inside that ask, and is stated in the pull request for the user's review.*

This takes up the reservation [ADR-0033](./0033-the-accessibility-surface-is-owned-by-the-root-not-by-cells.md)
left open ("The Cell Editor's own semantics are settled when the editor is built"; "a later version that
takes it up specifies it as a tree and checks it in layer 3") and the Definition of Done's §21.11 row
"The Cell Editor's own ARIA semantics", accepted in writing as out of scope from `0.1.0` to `0.4.0`.

## Context

The Cell Editor ([ADR-0010](./0010-chrome-seams-column-menu-editor-loading.md)) is one field floated
over its cell, outside the rows, so that no row renders for it (ADR-0003). Until now the field said
three things to assistive technology, each added with the feature that needed it: `aria-invalid` and
`aria-describedby` naming the message while a Reject or a refusal holds it (ADR-0034), `aria-busy` while
its commit is pending (ADR-0380), and `aria-autocomplete`, `aria-controls` and `aria-activedescendant`
while a completion list stands (ADR-0051).

What it did not say is what it is. Chromium's tree held it as a `textbox` with no name: the field
stands outside the `row` and the `gridcell`, so a reader that announces the focused element heard
"edit text, 7" and no column or row. Nor did it say the mode. Excel's editor has three, which its status
bar names: **Enter**, where an arrow commits and moves; **Edit**, where an arrow moves the caret; and
**Point**, where an arrow points at a Reference (ADR-0010's Overwrite and Caret, ADR-0051's Point). F2
switches between them, and its one effect is the mode: the text and the caret do not move, so a user who
cannot see the field's look learns nothing from the key, and then learns what an arrow does only by
pressing one, which in Enter commits the text.

## Decision

### 1. The field is named by the cell it edits

The field the edit is typed in, the core's own or the one a Chrome's `cellEditor` slot draws
([ADR-0390](./0390-react-takes-two-design-system-wrappers-mantine-first-and-mui-over-the-same-chrome-slots.md)),
carries `aria-label` set to the Chrome's words for the label id `cell-editor`, with the edited column's
header at `{column}` and the row's number in the result, counted from 1, at `{row}`. The built-in English
is `{column}, row {row}` ("Notional, row 5"; on a Sheet "D, row 10"). The row's number is the one the
range sentence and the Name Box use, and the cell's `aria-rowindex` less the header's rows.

- **The words are the Chrome's, by id** (ADR-0036, ADR-0203): `commandLabel` answers `cell-editor` in a
  Consumer's own words, and `japaneseGridWords` has them. The core holds no sentence of its own.
- **Not `aria-labelledby` naming the column's header.** The header holds the column menu's ▾ and the
  filter's mark, whose own names would join the field's, and it names no row.
- **Away from its row** (ADR-0011's note of 2026-10-07) the field keeps the cell it edits as its name,
  which is the cell the commit goes to.

### 2. The field is described by its mode

The same field carries `aria-description` set to the words of its mode: the label ids
`editor-mode-enter`, `editor-mode-edit` and `editor-mode-point`, in English "Enter mode", "Edit mode"
and "Point mode", Excel's status bar's words. A reader says it with the name as the field takes the
keyboard, so the editor opening is heard as "Notional, row 5, edit text, Enter mode".

- **A message outranks the mode.** While a Reject or a refusal holds the editor, `aria-describedby`
  names its message, and Chromium's accessible description is then the message (`aria-describedby`
  wins over `aria-description`). That is the sentence the user must act on; the mode is the description
  again once the message goes. Both attributes stay written, so neither is lost to the other's writer.
- **The Formula Bar's field keeps its own name** ("Formula Bar", ADR-0051) and takes no mode: its edit
  is the same edit, whose mode the cell's field and the live region say.

### 3. F2 says the mode it switched to, once, in the live region

A mode switched by F2 is written into the root's `polite` live region, in the mode's words, once per
press. The region gains a writer beside the range sentence, a Reject, a refusal and the Overwrite Notice
(ADR-0033, ADR-0034, ADR-0203, ADR-0142). It keeps their rules:

- **Only a key the user pressed for the mode.** Opening the editor writes nothing: the field's name and
  description are read as it takes the keyboard. A mode Point enters by an arrow after an operator, or
  leaves when a character is typed, is a side effect of typing the formula, whose text the reader already
  echoes; it changes the description and writes nothing, or every Reference pointed at would be read
  twice.
- **It goes with the editor.** When the edit ends, a mode sentence the region still holds is emptied,
  silently, as a range sentence is when the Selection collapses (ADR-0033's note of 2026-09-29): a region
  saying "Edit mode" with no editor open is the plausible wrong answer this design refuses. A sentence
  another writer put there since is left alone.
- **It does not displace a refusal said while the edit stands.** A refused commit, a Reject, or input
  lost behind a Pending Commit on a dropped circuit (ADR-0240 §11) is what the user must hear, while the
  mode is the field's description anyway. So once a refusal has been said during an edit, F2 changes the
  description and writes nothing, until the next edit opens. *(Added 2026-12-14, when CI's Server host
  typed an F2 held behind a commit lost with the circuit: the commit was refused aloud, and F2's mode
  sentence, written a moment later, replaced the refusal in the region.)*
- **It costs no row render** (A11Y-14). The region is the root's, and the field floats outside the rows.

### 4. A Chrome's field gets the same contract

The core writes the name and the description on the field a Chrome hands over, as it already writes
`aria-invalid` there. A Chrome does not write them (ADR-0030: a Wrapper may not touch the accessibility
surface), so swapping the Chrome changes nothing a reader hears (the spine's fourth rule).

## Verified against the tree

As ADR-0033's section of 2026-10-13 has it, no screen reader is run. Layer 2 asserts the attributes on
the core's field and on a Chrome's, the Consumer's words, the live region's writes and their emptying
(A11Y-22, A11Y-23). Layer 3 reads Chromium's accessibility tree over the DevTools protocol on `/sheet`
under both Chromes: the focused node is a `textbox` whose computed name and description are the ones
stated, before and after F2.

## Consequences

- **§21.11's row on the Cell Editor's own ARIA semantics is closed** by this contract. The Release Notes
  stop listing it as out of scope.
- **Four label ids join `gridLabelIds`** (`cellEditor`, `editorModeEnter`, `editorModeEdit`,
  `editorModePoint`), public in `@ex-grid/core`, with Japanese words in `japaneseGridWords`. A
  Consumer who answers `commandLabel` for every id it knows sees four more; one that answers none
  hears the English.
- **What a particular screen reader makes of it** is learned from users' reports, as ADR-0033 says of
  the whole surface.

## Rejected

- **Changing the field's role to `gridcell` content, or moving it into the row.** Moving it into the
  row is what ADR-0010 and ADR-0003 refused, for the rows' skipping. Giving it no role of its own
  loses the textbox a reader needs to type.
- **`aria-roledescription` for the mode** ("Enter mode editor"). It replaces the role's word that
  tells a reader typing goes here, and readers differ in how they say a custom role.
- **Saying every mode change in the live region.** Point is entered and left by typing; announcing
  it would read each Reference twice, against A11Y-10's rule that a move the reader already follows is
  not announced.
- **A Chrome deciding the words.** It already decides them, by id; deciding *when* they are said
  would make a reader hear something different under another Chrome.
