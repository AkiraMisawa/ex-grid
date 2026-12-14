Product: ExBoard
Kind: Added
Docs: exchart/export#formulas-in-the-csv
ADR: 0591

A Board takes `SanitizeFormulas` (`sanitizeFormulas` in React and the Script Core) and hands it to every chart it
draws, so each chart's saved CSV writes a field a spreadsheet would read as a formula after a single quote. Off unless
set.
