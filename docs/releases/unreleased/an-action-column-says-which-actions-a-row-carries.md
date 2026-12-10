Product: ExGrid
Kind: Added
Docs: exgrid/columns#mark--template-and-action-columns
ADR: 0020

An Action Column can say which of its actions a row carries: `ActionAvailable` on the column in Blazor
(`GridColumn<Row>.ActionColumn(...) with { ActionAvailable = (row, action) => ... }`), `actionAvailable` in
`actionColumn`'s options in React. An action a row withholds has no button: nothing is painted, pressed or announced, and
Space does nothing on a cell whose one action is withheld, so a row with nothing to act on, a blank row kept for the next
record, no longer shows a button whose only outcome is a refusal. In a cell that still carries another action, a withheld
one keeps its place. A press on a button its row no longer offers is refused with a new reason, `ActionWithheld`
(`'actionWithheld'`): a `switch` that names every `ActionRefusalReason` has a fourth one to name, raised only by a column
that declares the rule.
