Product: ExGrid
Kind: Fixed
Docs: exgrid/selection#the-page-follows-the-focus
ADR: 0204

A Cell Editor the browser scrolls into view by itself no longer lands under the Pinned Columns or under the header. It
did when a Consumer's code called `focus()` or `scrollIntoView()` on the field holding the keyboard, and when the grid's
root was moved in the document (`Element.moveBefore`): since 0.3.0 the editor was put at the edge of the grid's rows,
over the Pinned Columns' cells and behind the header. The grid now tells the browser what covers its rows, as scroll
padding while an editor stands and as the Keyboard Field's scroll margin otherwise, so the field is brought in just
right of the Pinned Columns and just below the header. A key typed in an editor that was scrolled out of view with the
wheel brings its caret in clear of them the same way. A Sheet is drawn by the same grid and gets the same. Nothing
changes for a grid's own moves, and there is nothing to set.
