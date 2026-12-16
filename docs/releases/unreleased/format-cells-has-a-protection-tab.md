Product: ExSheet
Kind: Breaking
Docs: exsheet/formatting#format-cells
ADR: 0650

Format Cells has a sixth tab, Protection. A Chrome of your own that draws the dialog in .NET (`ISheetChrome`'s Format
Cells) must now draw a tab and a panel marked `protection`, with a checkbox marked `locked`, or the dialog is refused
when it opens; `SheetFormatCellsView.Locked` and `SheetFormatCellsLabels.Locked` and `LockedHint` carry what it shows.
The built-in, MudBlazor, Mantine and MUI Chromes draw it already.
