Product: ExSheet
Kind: Behaviour
Docs: exsheet/formulas#the-engine-on-its-own
ADR: 0510

`ExSheet.Engine` and Format Cells read a Held Culture's conventions from the family's Culture Table, and no longer from the
machine's ICU data, so a Sheet's Values are shown and typed text is read alike on every server: hu-HU's built-in currency
has two decimal places whichever ICU the machine holds, and en-ZA's decimal separator is a comma on Ubuntu 24.04 too.
`Sheet.Culture` and `Workbook.Culture` answer the culture that is read. A `CultureInfo` of a Held Culture whose conventions
you changed is read as its name's; a culture the table does not hold is read as you gave it.
