using System.Globalization;
using ExGrid.Columns;
using ExGrid.Rows;

namespace ExGrid.Docs.Examples.Grid;

/// <summary>A line of the pinned-rows Example: a position, or the totals line the source puts after the result.</summary>
public sealed record DeskTotal(int? Id, RowKind Kind, string Desk, string Instrument, int Quantity, decimal Pnl)
{
    private static readonly CultureInfo Invariant = CultureInfo.InvariantCulture;

    /// <summary>The positions of <see cref="Position.Sample"/>, as lines.</summary>
    public static DeskTotal[] Sample() =>
        [.. Position.Sample().Select(p => new DeskTotal(p.Id, RowKind.Detail, p.Desk, p.Instrument, p.Quantity, p.Pnl))];

    /// <summary>The totals line after whatever the Filter and the Sort leave. The source asks for it again whenever
    /// the result changes, so it always adds up what is shown.</summary>
    public static IReadOnlyList<DeskTotal> TotalsOf(IReadOnlyList<DeskTotal> result) =>
        [new(null, RowKind.Total, $"Total ({result.Count})", "", result.Sum(l => l.Quantity), result.Sum(l => l.Pnl))];

    /// <summary>The columns, held once: a new list on every render would paint every row again.</summary>
    public static readonly GridColumn<DeskTotal>[] Columns =
    [
        new("Id", ColumnType.Number, l => l.Id, width: Fixed(70), align: CellAlign.Left),
        new("Desk", ColumnType.Text, l => l.Desk, width: Fixed(120)),
        new("Instrument", ColumnType.Text, l => l.Instrument, width: Fixed(120)),
        new("Quantity", ColumnType.Number, l => l.Quantity, width: Fixed(110), format: v => ((int)v).ToString("N0", Invariant)),
        new("Pnl", ColumnType.Number, l => l.Pnl, header: "P&L", width: Fixed(140), format: v => ((decimal)v).ToString("N2", Invariant)),
    ];

    /// <summary>Which lines are totals, so the grid draws them as such.</summary>
    public static readonly Func<DeskTotal, RowKind> KindOf = line => line.Kind;

    private static ColumnWidthSpec Fixed(double px) => new(ColumnWidth.Fixed(px));
}
