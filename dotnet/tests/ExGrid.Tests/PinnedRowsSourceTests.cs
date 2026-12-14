using Xunit;

namespace ExGrid.Tests;

/// <summary>
/// The bundled sources and Pinned Rows (ADR-0600, sections 6 and 7): <c>GridSource.From</c> puts the Consumer's
/// trailing rows after the result and asks for them again as the result changes (VZ-25), and
/// <c>GridSource.Fetch</c> reads the Pinned Rows its Window does not hold and hands them in
/// <see cref="IPinnedRowsSource{TRow}.PinnedRows"/> (VZ-26). The Script Core's counterpart is
/// <c>packages/core/test/pinned-rows-sources.test.ts</c>.
/// </summary>
public class PinnedRowsSourceTests
{
    private static Trade[] Lines() => [new("Rates", 30m), new("Credit", 10m), new("Rates", 20m)];

    private static IReadOnlyList<Trade> TotalOf(IReadOnlyList<Trade> result)
        => [new Trade("Total", result.Sum(line => (decimal)line.Amount!))];

    private static decimal[] Amounts(IReadOnlyList<Trade> window) => [.. window.Select(line => (decimal)line.Amount!)];

    [Fact] // ADR-0600 section 7, VZ-25: the trailing rows stand after the result whatever the Sort, and follow the Filter and an edit
    public void Trailing_rows_follow_the_result()
    {
        var source = GridSource.From<Trade>(Lines(), TotalOf);
        source.OnColumnsChanged(TradeColumns.All);
        Assert.Equal([30m, 10m, 20m, 60m], Amounts(source.Window));
        Assert.Equal(4, source.TotalCount);

        source.OnSortChanged([new SortSpec("Amount", SortDirection.Descending)]);
        Assert.Equal([30m, 20m, 10m, 60m], Amounts(source.Window));

        source.OnFilterChanged(TradeColumns.FilterOn("Book", new FilterClause(FilterOperator.Equals, "Rates")));
        Assert.Equal([30m, 20m, 50m], Amounts(source.Window));

        var edited = source.Window[1];
        source.ReplaceRow(edited, edited with { Amount = 25m });
        Assert.Equal([30m, 25m, 55m], Amounts(source.Window));
    }

    [Fact] // ADR-0600 section 7, VZ-25: a trailing row is not the source's, and ReplaceRow does not reach it
    public void A_trailing_row_is_not_the_sources_row()
    {
        var source = GridSource.From<Trade>(Lines(), TotalOf);
        source.OnColumnsChanged(TradeColumns.All);
        var total = source.Window[3];
        Assert.ThrowsAny<ArgumentException>(() => source.ReplaceRow(total, total with { Amount = 1m }));
    }

    [Fact] // ADR-0600 section 7, VZ-25: the version moves when the count of trailing rows moves
    public void The_version_moves_when_the_trailing_count_moves()
    {
        var count = 1;
        var source = GridSource.From<Trade>(Lines(), result => count == 1 ? TotalOf(result) : []);
        source.OnColumnsChanged(TradeColumns.All);
        source.ReplaceRow(source.Window[0], source.Window[0] with { Amount = 31m });
        var version = source.RowSequenceVersion;
        count = 0;
        source.ReplaceRow(source.Window[0], source.Window[0] with { Amount = 32m });
        Assert.Equal(3, source.Window.Count);
        Assert.Equal(version + 1, source.RowSequenceVersion);
    }

    [Fact] // ADR-0600 section 7, VZ-25: a trailing row that is a row of the result, or under one of its keys, is refused by name
    public void A_trailing_row_that_repeats_the_result_is_refused()
    {
        var lines = Lines();
        Assert.Throws<ArgumentException>(() => GridSource.From<Trade>(lines, result => [result[0]]));
        var keyed = Assert.Throws<ArgumentException>(() => GridSource.From<Trade>(lines, line => line.Book!, _ => [new Trade("Rates", 0m)]));
        Assert.Contains("Row Key", keyed.Message, StringComparison.Ordinal);
    }

    [Fact] // ADR-0600 section 6: GridSource.From hands every Pinned Row in its Window
    public void The_in_memory_source_takes_the_counts()
    {
        var source = GridSource.From<Trade>(Lines());
        source.OnPinnedRowsChanged(2, 1);
        Assert.Empty(source.PinnedRows);
        Assert.Throws<ArgumentOutOfRangeException>(() => source.OnPinnedRowsChanged(-1, 0));
    }

    private sealed class Server
    {
        public List<GridQuery> Asked { get; } = [];
        public int Total { get; set; } = 1000;

        public FetchingGridSource<Trade> Source()
        {
            var source = GridSource.Fetch<Trade>((query, _) =>
            {
                Asked.Add(query);
                var start = Math.Min(query.Range.Start, Total);
                var end = Math.Min(Total, query.Range.Start + query.Range.Count);
                var rows = Enumerable.Range(start, end - start).Select(at => new Trade($"Row {at}")).ToArray();
                return ValueTask.FromResult(new GridPage<Trade>(rows, start, Total));
            }, readAheadRows: 0);
            source.OnColumnsChanged(TradeColumns.All);
            return source;
        }
    }

    private static string[] Pinned(FetchingGridSource<Trade> source) => [.. source.PinnedRows.Select(each => $"{each.Position}:{each.Row.Book}")];

    [Fact] // ADR-0600 section 6, VZ-26: the Pinned Rows the Window does not hold are read once each, and kept through a scroll
    public async Task The_fetching_source_reads_the_pinned_rows_once()
    {
        var server = new Server();
        var source = server.Source();
        await source.OnRangeNeededAsync(new RowRange(400, 20));
        source.OnPinnedRowsChanged(2, 1);
        Assert.Equal(["0:Row 0", "1:Row 1", "999:Row 999"], Pinned(source));
        var asked = server.Asked.Count;

        await source.OnRangeNeededAsync(new RowRange(600, 20));
        Assert.Equal(["0:Row 0", "1:Row 1", "999:Row 999"], Pinned(source));
        Assert.Equal(asked + 1, server.Asked.Count);
    }

    [Fact] // ADR-0600 section 6, VZ-26: a Sort drops them, and they are read again under it
    public async Task A_sort_reads_the_pinned_rows_again()
    {
        var server = new Server();
        var source = server.Source();
        await source.OnRangeNeededAsync(new RowRange(400, 20));
        source.OnPinnedRowsChanged(1, 0);
        Assert.Single(source.PinnedRows);
        var asked = server.Asked.Count;
        source.OnSortChanged([new SortSpec("Book", SortDirection.Descending)]);
        Assert.Equal(asked + 1, server.Asked.Count);
        // The restart's first page holds row 0, so nothing more is asked for it.
        Assert.Empty(source.PinnedRows);
    }
}
