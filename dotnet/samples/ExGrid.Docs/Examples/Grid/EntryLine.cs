namespace ExGrid.Docs.Examples.Grid;

/// <summary>A line of an order ticket: a record once it has a kind, and until then a blank line to type one into.</summary>
public sealed record EntryLine(int Line, string Kind, string Instrument, int? Quantity)
{
    /// <summary>Whether the line has no kind yet.</summary>
    public bool IsBlank => Kind.Length == 0;

    /// <summary>Six records with four blank lines below them, the same on every call.</summary>
    public static List<EntryLine> Sample() =>
    [
        new(1, "Buy", "UST 10Y", 5_000),
        new(2, "Sell", "Bund 5Y", 2_500),
        new(3, "Buy", "Gilt 30Y", 1_200),
        new(4, "Buy", "JGB 10Y", 8_000),
        new(5, "Sell", "CDX IG", 3_000),
        new(6, "Buy", "SPX Dec", 400),
        new(7, "", "", null),
        new(8, "", "", null),
        new(9, "", "", null),
        new(10, "", "", null),
    ];
}
