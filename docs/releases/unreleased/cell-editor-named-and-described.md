Product: ExGrid
Kind: Added
Docs: exgrid/editing#editable-columns-and-the-edit-intent
ADR: 0580

The Cell Editor's field is named by the cell it edits (`Notional, row 12`) and described by its mode (`Enter mode`, `Edit mode`, `Point mode`), and F2 says the mode it switched to in the grid's live region, without displacing a refusal said during the same edit. The words are the Chrome's, by `GridLabelIds.CellEditor` and the three `EditorMode` ids; ExSheet's editor and a Chrome's own editor field carry them too.
