Product: ExSheet
Kind: Fixed
Docs: exsheet/formulas#the-engine-on-its-own
ADR: 0071

`ExSheet.Engine` under de-CH writes and reads a number's groups with the right single quotation mark U+2019 on every machine,
`1’234’567.50`. On a server whose ICU data is version 78 or later (Ubuntu 26.04's), which writes de-CH's groups with the
apostrophe U+0027, the engine showed `1'234'567.50` and read `1’234.5` as text; it now shows and reads there what it does
everywhere else. A de-CH culture whose separator you set to the apostrophe yourself shows U+2019 too.
