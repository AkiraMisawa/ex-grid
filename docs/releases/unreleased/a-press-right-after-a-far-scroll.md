Product: ExGrid
Kind: Fixed
ADR: 0012

A press made at once after a script scrolled far, before the browser's next frame, was sometimes dropped:
it set no Focus and selected nothing, because the browser aimed it at the scroll content where the rows had
not been painted yet. It now lands on the cell under the pointer, a Pinned Row's included, however the
frame and the press fall.
