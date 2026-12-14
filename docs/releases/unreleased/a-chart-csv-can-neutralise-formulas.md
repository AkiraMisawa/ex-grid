Product: ExChart
Kind: Added
Docs: exchart/export#formulas-in-the-csv
ADR: 0591

A chart's saved CSV can be made safe for a spreadsheet: set `SanitizeFormulas` (`sanitizeFormulas` in React and the
Script Core) and every field that begins with `=`, `+`, `-` or `@`, their full-width forms, a tab, a carriage return
or a line feed is written after a single quote, so a spreadsheet shows it as text; a number keeps its sign. It is off
unless set, as AG Grid's option of the same name is. `chartCsvLong`, `chartCsvWide`, `ChartCsv.Long` and
`ChartCsv.Wide` take it as an argument; the two C# methods gain `bool sanitizeFormulas = false` after `view`, so
code compiled against this version changes nothing.
