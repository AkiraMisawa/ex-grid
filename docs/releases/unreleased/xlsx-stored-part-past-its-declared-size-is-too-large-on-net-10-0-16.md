Product: Data
Kind: Fixed
ADR: 0330

On .NET 10.0.16, an `.xlsx` whose stored part holds more bytes than its zip entry declares is refused as `TooLarge` again,
naming the part and the Sheet, as on earlier runtimes. That runtime cuts a stored entry at its declared size, so
`ExGrid.Data.Xlsx`, and `ExSheet.Xlsx` through it, refused such a file as `Malformed`, as XML that is not well-formed. No
limit changed.
