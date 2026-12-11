Product: ExGrid
Kind: Fixed
Docs: getting-started#requirements
ADR: 0560

The C# packages are supported on .NET 11 as well as on .NET 10, and 0.4.0's Known limitation is taken back. .NET 11
converts a `double` or a `float` to `decimal` with every binary digit, and reads a time written `24:00` as the next
midnight; the packages now read both themselves, as .NET 10 does, so in an application on .NET 11 a `float` column no
longer throws, `GridSource.From` compares numbers at fifteen significant digits again, a sum or an average taken in C# no
longer carries a `double`'s binary noise, and a date whose hour is written 24 in a CSV file, a View State or a pivot
item's key is refused as it is on .NET 10. Nothing changes on .NET 10. The packages now target `net10.0` and `net11.0`: an application on .NET 11 takes the
`net11.0` build, whose Blazor dependency is `Microsoft.AspNetCore.Components.Web` 11.0.0, and CI runs every test of
the C# packages on both, each on its own runtime. One answer stays the runtime's: .NET 11 checks a zip entry's checksum as it is read, so an `.xlsx` file with a part
that does not match its checksum is refused there, where .NET 10 reads it.
