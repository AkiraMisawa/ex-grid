Product: ExGrid
Kind: Fixed
Docs: exgrid/editing#validation
ADR: 0380

On Blazor, an Escape pressed while an edit, a paste or a fill was being answered in .NET was always said as cancelled,
even when a synchronous `OnEdit` or `OnPaste` had already written it and the write stood. The grid now waits for .NET to
say whether the cancel came in time: if it did, nothing is written and the editor keeps the text, as before; if the
handler had already written, the edit ends on it and the live region says "The edit had already been made, so it was
not cancelled." (a paste or a fill says the same of itself). In React, a handler whose write is made on a server can
get the same by calling the new `intent.answersCancel()` on `GridEditIntent`, `GridPasteIntent` and `GridFillIntent`
and settling its promise with what happened. A Sheet is drawn by the same grid and gets the same.
