Product: ExGrid
Kind: Behaviour
Docs: exgrid/appearance#visual-tokens
ADR: 0034

A cell's message is drawn in the error colour only where its cell's Cell State is `Error`, or where it is the Reject or
refusal an editor is held with. The message of a cell in any other state was red too, so a description such as
"Overridden by the desk" read as an error; it is now drawn in the header's text colour inside a thin line, which
`--ex-message-color` and `--ex-message-outline` set, and a Chrome's `cellMessage` slot is handed the cell's state as
`cellState`. If you show a message that is an error on a cell whose `CellState` (`cellState` in React) does not answer
`Error`, answer `Error` for that cell to keep it red.
