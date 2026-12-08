Product: ExPivot
Kind: Behaviour
Docs: data#cultures
ADR: 0510

`ExPivot.Engine` formats a report's labels and values from the family's Culture Table for a Held Culture, the table
`@ex-grid/pivot-engine` formats from in the browser, and no longer from the machine's ICU data: a report computed on a .NET
server reads the same on every machine, and the same as one computed in the browser. `PivotOptions.Culture` answers the
culture that is read. A `CultureInfo` of a Held Culture whose conventions you changed is read as its name's; how text Items
are ordered is still the machine's.
