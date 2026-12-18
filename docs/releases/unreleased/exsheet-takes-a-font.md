Product: ExSheet
Kind: Added
Docs: exsheet#a-sheet-in-any-font-size
ADR: 0630

ExSheet takes `Font` and `OnFontProblem` (`font` and `onFontProblem` in React), as ExGrid does: any size and family,
measured by the browser once per page. The Sheet measures its columns in the font's characters, so Excel's 8.43
characters are 8.43 of its digits, and measures them again when a web font arrives.
