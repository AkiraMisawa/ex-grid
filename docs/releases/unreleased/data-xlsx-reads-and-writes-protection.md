Product: Data
Kind: Added
ADR: 0650

`ExGrid.Data.Xlsx` and `@ex-grid/data-xlsx` read and write protection: a cell format's `Protection` (`XlsxProtection`,
its Locked and Hidden), and the sheet writer's `Protect` (`protect`), which writes a worksheet protected with Excel's default settings and no password.
