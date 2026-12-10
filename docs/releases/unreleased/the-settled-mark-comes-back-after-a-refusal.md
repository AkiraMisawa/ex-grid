Product: ExGrid
Kind: Fixed
Docs: exgrid/selection#driving-the-grid-from-a-script
ADR: 0220

The Settled Mark (`data-ex-settled`) comes back after a refused paste, fill or Delete made within the moment a new
Selection of several cells waits to be announced. The refusal is said in place of the Selection's sentence, and the grid
then read itself as still owing that sentence until something else repainted it, so a script that selected a range, pasted
at once and waited for the mark waited for ever. What was painted and what was written were right throughout.
