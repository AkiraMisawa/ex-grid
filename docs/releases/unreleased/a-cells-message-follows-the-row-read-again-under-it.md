Product: ExGrid
Kind: Fixed
Docs: exgrid/appearance#visual-tokens
ADR: 0034

A cell's message no longer goes for good when its row is read again under a Focus or a pointer that did not move. The
grid asks about the cell again at once, so the message stays, with the sentence of the row now there, and a message
opens when a read flags the cell the Focus already stands on. Since 0.3.0 the message went at the first read and came
back only once the Focus moved, so on a live source it could not be read, and a test that read it passed or failed by
timing. `CellMessageOf` (`cellMessage` in React) is called once more for each read that hands the row at that one cell back
as another object.
