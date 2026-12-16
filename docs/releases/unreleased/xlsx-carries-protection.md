Product: ExSheet
Kind: Behaviour
Docs: exsheet/xlsx#two-packages--and-no-component
ADR: 0650

An `.xlsx` file's protection is carried: a cell format's Locked and a worksheet's Protect Sheet open as a Protected
Sheet and are written again, where before a protected worksheet opened unprotected with a line in the Open Report. A
workbook that opened writable may now open with cells that refuse a write. The Open Report's `Protection` line is said
only for what is still not carried, its detail naming `password`, `allowances` or `ranges`, and a new kind,
`HiddenFormulas`, says a cell's hidden flag.
