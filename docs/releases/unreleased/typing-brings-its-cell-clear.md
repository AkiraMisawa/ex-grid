Product: ExGrid
Kind: Fixed
Docs: exgrid/selection#the-page-follows-the-focus
ADR: 0204

Typing into a cell that the wheel or the scrollbar has left partly under the header or the Pinned Columns now brings the
whole cell into view first. Before, the key that opened the Cell Editor there left the editor where the cell stood, part
of it under a Pinned Column, and a key typed in an open editor that the wheel had moved under them brought only its
caret back. The key that opens the editor (a character, `F2`, `Backspace`, an IME's composition) and each key typed in
it now scroll the grid so that the cell stands just below the header and just right of the Pinned Columns, as a
spreadsheet scrolls to the active cell when typing begins. Over a Pinned Column only the rows move; a cell wholly in view
moves nothing; an editor whose row was scrolled right out of the rows on screen is not chased. A Sheet is drawn by the
same grid and gets the same.
