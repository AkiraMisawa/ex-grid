Product: ExSheet
Kind: Added
Docs: exsheet/workbook#protecting-a-sheet
ADR: 0650

A Sheet can be protected, as Excel's is, without a password. Every cell is Locked unless its Cell Format says otherwise
(`CellFormatChange`'s `Locked`, and Format Cells' new Protection tab), and a Protected Sheet refuses, whole, any write
that covers a Locked cell (`CellLocked`, naming the first such cell) and every change to a format, a column's width
and its rows and columns (`SheetProtected`). `Workbook.Protect` and `Unprotect` switch it on the engine,
`ProtectSheetAsync` and `UnprotectSheetAsync` (`protectSheet`, `unprotectSheet`) on the component, and
`AllowSheetProtection` (`allowSheetProtection`), off by default, offers the user Protect Sheet and Unprotect Sheet in a
tab's menu. Switching is no undo step and empties the undo stack. A Protected Sheet's tab carries a lock mark.
