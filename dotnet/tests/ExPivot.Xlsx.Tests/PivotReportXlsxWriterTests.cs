using System.Globalization;
using ExPivot.Engine;
using Xunit;

namespace ExPivot.Xlsx.Tests;

/// <summary>
/// What the shared cases cannot hold of a report's write (ADR-0640 §6): a report past a worksheet's rows or columns, a
/// label a cell cannot hold, a write cancelled, and that a refusal leaves the stream as it was. Each needs a source or a
/// text no case file writes; <c>packages/pivot-xlsx/test/write-report.test.ts</c> holds the same of
/// <c>@ex-grid/pivot-xlsx</c>.
/// </summary>
public class PivotReportXlsxWriterTests
{
    private sealed record Sale(string Region, double Amount);

    private static readonly PivotLayout Layout = new()
    {
        Rows = [new PivotFieldPlacement("Region")],
        Values = [new PivotValueField("Amount", PivotAggregation.Sum)],
    };

    private static readonly PivotXlsxOptions EnUs = new()
    {
        Settings = PivotReportSettings.From(new PivotOptions { Culture = CultureInfo.GetCultureInfo("en-US") }),
    };

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private static LocalPivotReportSource SourceOf(params string[] regions)
        => PivotReportSource.From(PivotSource.From(
            [.. regions.Select((region, index) => new Sale(region, index + 0.5))],
            PivotFields.Of<Sale>().Text("Region", sale => sale.Region).Number("Amount", sale => sale.Amount)));

    // The source, its Windows answered as alter makes them.
    private static PivotReportSource Altered(PivotReportSource inner, Func<PivotReportUpdate, PivotReportUpdate> alter)
        => PivotReportSource.Fetch(inner.Fields, inner.Features, inner.UpdateMode,
            async (request, ct) => alter(await inner.WindowAsync(request, ct)));

    private static async Task<PivotXlsxException> Refused(PivotReportSource source, MemoryStream stream)
    {
        var refused = await Assert.ThrowsAsync<PivotXlsxException>(async () => await PivotReportXlsxWriter.WriteAsync(source, Layout, stream, EnUs, Token));
        Assert.Equal(0, stream.Length);
        return refused;
    }

    [Fact] // ADR-0640 §6: a report of more rows than a worksheet is refused as TooManyRows
    public async Task A_report_of_more_rows_than_a_worksheet_is_refused()
    {
        await using var inner = SourceOf("East", "West");
        await using var source = Altered(inner, update => update with { Metadata = update.Metadata! with { RowCount = 1_048_576 } });
        using var stream = new MemoryStream();
        var refused = await Refused(source, stream);
        Assert.Equal(PivotXlsxRefusal.TooManyRows, refused.Reason);
        Assert.Equal("The report has 1048576 rows, which with its 1 rows of filters and headers is more than a worksheet's 1048576.", refused.Message);
    }

    [Fact] // ADR-0640 §6: a report of more columns than a worksheet is refused as TooManyColumns
    public async Task A_report_of_more_columns_than_a_worksheet_is_refused()
    {
        await using var inner = SourceOf("East", "West");
        await using var source = Altered(inner, update => update with
        {
            Metadata = update.Metadata! with { ValueColumns = [.. Enumerable.Repeat(update.Metadata.ValueColumns[0], 16_384)] },
        });
        using var stream = new MemoryStream();
        var refused = await Refused(source, stream);
        Assert.Equal(PivotXlsxRefusal.TooManyColumns, refused.Reason);
        Assert.Equal("The report has 16385 columns, its label columns counted, which is more than a worksheet's 16384.", refused.Message);
    }

    [Fact] // ADR-0640 §6: a label longer than a cell holds is refused as Text, naming its row
    public async Task A_label_longer_than_a_cell_holds_is_refused()
    {
        await using var source = SourceOf("East", new string('x', 32_768));
        using var stream = new MemoryStream();
        var refused = await Refused(source, stream);
        Assert.Equal(PivotXlsxRefusal.Text, refused.Reason);
        Assert.Equal("The label of row 2 is 32768 characters long, and a cell of Excel holds at most 32767.", refused.Message);
    }

    [Fact] // ADR-0640 §6: a label holding half of a surrogate pair is refused as Text
    public async Task A_label_holding_half_a_surrogate_pair_is_refused()
    {
        await using var source = SourceOf("East\uD83D");
        using var stream = new MemoryStream();
        var refused = await Refused(source, stream);
        Assert.Equal(PivotXlsxRefusal.Text, refused.Reason);
        Assert.Equal("The label of row 1 holds half of a surrogate pair, which a file cannot carry.", refused.Message);
    }

    [Fact] // ADR-0640 §6: a sheet name Excel would not take is refused, and nothing reaches the stream
    public async Task A_sheet_name_Excel_would_not_take_writes_nothing()
    {
        await using var source = SourceOf("East");
        using var stream = new MemoryStream();
        await Assert.ThrowsAsync<ArgumentException>(async () =>
            await PivotReportXlsxWriter.WriteAsync(source, Layout, stream, EnUs with { SheetName = "a:b" }, Token));
        Assert.Equal(0, stream.Length);
    }

    [Fact] // ADR-0640 §6: a write cancelled before it starts throws, and nothing reaches the stream
    public async Task A_cancelled_write_writes_nothing()
    {
        await using var source = SourceOf("East");
        using var stream = new MemoryStream();
        using var cancelled = new CancellationTokenSource();
        await cancelled.CancelAsync();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(async () =>
            await PivotReportXlsxWriter.WriteAsync(source, Layout, stream, EnUs, cancelled.Token));
        Assert.Equal(0, stream.Length);
    }

    [Fact] // ADR-0640 §3, §4: the answer names the Source Version, and the file reads back as the report's cells under frozen panes
    public async Task A_report_written_reads_back()
    {
        await using var source = SourceOf("East", "West");
        using var stream = new MemoryStream();
        var written = await PivotReportXlsxWriter.WriteAsync(source, Layout, stream, EnUs, Token);
        Assert.NotEqual("", written.SourceVersion);
        Assert.Equal(3, written.RowCount);
        Assert.Equal(2, written.ColumnCount);
        Assert.Empty(written.NotCarried);

        stream.Position = 0;
        using var reader = await ExGrid.Data.Xlsx.XlsxReader.OpenAsync(stream, cancellationToken: Token);
        var sheet = await reader.ReadSheetAsync(0);
        Assert.True(sheet.FrozenPanes);
        var cells = sheet.Cells;
        Assert.Equal(["A1", "B1", "A2", "B2", "A3", "B3", "A4", "B4"], cells.Select(cell => cell.Reference));
        Assert.Equal(["Row Labels", "Sum of Amount", "East", "West", "Grand Total"],
            cells.Where(cell => cell.Type == ExGrid.Data.Xlsx.XlsxCellType.SharedString).Select(cell => cell.Text));
        Assert.Equal(["0.5", "1.5", "2"], cells.Where(cell => cell.Type == ExGrid.Data.Xlsx.XlsxCellType.Number).Select(cell => cell.Value));
    }
}
