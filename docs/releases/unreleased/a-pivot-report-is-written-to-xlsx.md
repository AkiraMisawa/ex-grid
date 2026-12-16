Product: ExPivot
Kind: Added
Docs: expivot/xlsx
ADR: 0640

Two new packages, `ExPivot.Xlsx` and `@ex-grid/pivot-xlsx`, write the report a Pivot Layout makes to an `.xlsx` file
as the cells it shows: `PivotReportXlsxWriter.WriteAsync(source, layout, stream)` and
`writePivotReportXlsx(source, layout)`, over a report source, with no component. The report filters come first, then
one row per header tier, labels as text and values as numbers in the Excel format code of each Value Field's number
format, with the header rows and the label columns frozen. A format Excel has no code for is listed in the answer's
`NotCarried`, and a report that does not fit a worksheet, or that the source refuses, is refused by name with nothing
written. The file is not an Excel PivotTable.
