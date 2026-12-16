Product: ExSheet
Kind: Behaviour
Docs: exsheet/workbook#protecting-a-sheet
ADR: 0650

The Sheet Document is at version 10 (`SheetDocument.CurrentVersion`), which records a Sheet's protection and each
recorded Locked. Documents of versions 1 to 9 open as before, with no Sheet protected; a document written by this
version is refused by an earlier ExSheet, so move every reader of your saved documents before the first writer.
