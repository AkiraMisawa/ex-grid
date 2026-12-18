Product: ExPivot
Kind: Added
Docs: expivot#a-pivot-in-any-font-size
ADR: 0630

ExPivot takes `Font` and `OnFontProblem` (`font` and `onFontProblem` in React), as ExGrid does, for the report and
Show Details' records: any size and family, measured by the browser once per page. The label columns are sized in the
font's widths, and again when a web font arrives.
