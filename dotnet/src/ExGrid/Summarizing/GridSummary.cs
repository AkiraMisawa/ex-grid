using System.Globalization;
using ExGrid.Data;
using ExGrid.Selection;

namespace ExGrid.Summarizing;

/// <summary>
/// The reference implementation of a Selection Summary (ADR-0130), which
/// <see cref="InMemoryGridSource{TRow}"/> answers with and a remote Source is held to — as
/// <see cref="Finding.GridFind"/> is for Find.
///
/// <para>Each figure means the Aggregation of the same name (<see cref="AggregateAccumulator"/>,
/// ExPivot's one definition): a number is in every figure; text, a Boolean and a date are counted
/// and are never a number; a blank is in none. A cell covered by two ranges counts once. A column
/// with no value of its own (an Action Column) is blank. Where no cell holds a number, the figures
/// that read numbers are empty, and only Count is shown, as in Excel's status bar.</para>
/// </summary>
public static class GridSummary
{
    /// <summary>
    /// The figures <paramref name="request"/> asks for over <paramref name="rows"/> — the result in
    /// its current order.
    /// </summary>
    /// <param name="rows">Every row of the result, in the order the request was read in.</param>
    /// <param name="request">The question.</param>
    /// <param name="valueOf">A column's value accessor by name, or null for a column with no value
    /// (an Action Column) or one this Source does not know: its cells are blank.</param>
    public static GridSummaryResult Of<TRow>(
        IReadOnlyList<TRow> rows, GridSummaryRequest request, Func<string, Func<TRow, object?>?> valueOf)
    {
        ArgumentNullException.ThrowIfNull(rows);
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(valueOf);

        var columnCount = request.Columns.Count;
        var values = new Func<TRow, object?>?[columnCount];
        for (var i = 0; i < columnCount; i++)
            values[i] = valueOf(request.Columns[i]);

        var accumulator = new AggregateAccumulator();
        foreach (var (row, column) in Cells(request, rows.Count))
        {
            if (values[column] is { } value)
                accumulator.Add(value(rows[row]));
        }
        return Answer(accumulator, request.Figures);
    }

    /// <summary>The figures asked for, read from an accumulator over the selected cells. Answerers
    /// that fold cells in themselves do it through <see cref="GridSummaryCells"/>.</summary>
    internal static GridSummaryResult Answer(
        AggregateAccumulator accumulator, SummaryFigures figures, Func<SummaryFigures, AggregateResult, string?>? textOf = null)
    {
        ArgumentNullException.ThrowIfNull(accumulator);
        var answers = new Dictionary<SummaryFigures, AggregateResult>();
        foreach (var figure in SummaryFigureOrder.Each)
        {
            if ((figures & figure) == 0)
                continue;
            answers[figure] = !SummaryFigureOrder.IsCount(figure) && accumulator.Numbers == 0
                ? AggregateResult.Empty
                : accumulator.Read(SummaryFigureOrder.AggregationOf(figure));
        }
        var texts = new Dictionary<SummaryFigures, string>();
        if (textOf is not null)
        {
            foreach (var (figure, answer) in answers)
            {
                if (answer.IsNumber && !SummaryFigureOrder.IsCount(figure) && textOf(figure, answer) is { } text)
                    texts[figure] = text;
            }
        }
        return GridSummaryResult.Answered(answers, texts);
    }

    /// <summary>
    /// A figure's own text, where no format applies (ADR-0130): a count as a whole number; a number summed
    /// exactly as it is, to ten decimal places; a <c>double</c> to ten significant digits, as Excel's
    /// status bar shows one. The Script Core's <c>summaryFigureText</c> writes the same.
    /// </summary>
    internal static string FigureText(SummaryFigures figure, AggregateResult value)
    {
        if (SummaryFigureOrder.IsCount(figure))
            return (value.Exact ?? DecimalReading.Of(value.Number)).ToString("0", CultureInfo.InvariantCulture);
        return value.Exact is { } exact
            ? AggregateArithmetic.Canonical(Math.Round(exact, 10)).ToString(CultureInfo.InvariantCulture)
            : value.Number.ToString("G10", CultureInfo.InvariantCulture);
    }

    /// <summary>
    /// Every selected cell once, as a row and a position in the request's columns, band by band
    /// (<see cref="Bands"/>): a cell covered by two ranges is visited once, and rows past
    /// <paramref name="rowCount"/> are not cells.
    /// </summary>
    public static IEnumerable<(int Row, int Column)> Cells(GridSummaryRequest request, int rowCount)
    {
        ArgumentNullException.ThrowIfNull(request);
        foreach (var (top, bottom, columns) in Bands(request.Ranges, rowCount, request.Columns.Count))
        {
            for (var row = top; row < bottom; row++)
            {
                foreach (var column in columns)
                    yield return (row, column);
            }
        }
    }

    /// <summary>
    /// The selected cells as bands of rows, each with the columns some range covers across the
    /// whole band, so a cell under two ranges is visited once and a whole column of a million rows
    /// is one band. Rows past <paramref name="rowCount"/> and columns past
    /// <paramref name="columnCount"/> are not cells.
    ///
    /// <para>The ranges' edges are swept in row order, each range entering at its top and leaving at its
    /// bottom, so the cost follows the ranges and the columns they cover, never their number squared: a
    /// Consumer places a Selection of as many ranges as rows meet its condition (ADR-0050 item 4's note of
    /// 2026-11-12).</para>
    /// </summary>
    public static IEnumerable<(int Top, int Bottom, int[] Columns)> Bands(
        IReadOnlyList<SelectionRange> ranges, int rowCount, int columnCount)
    {
        ArgumentNullException.ThrowIfNull(ranges);
        return Swept(ranges, rowCount, columnCount);
    }

    private static IEnumerable<(int Top, int Bottom, int[] Columns)> Swept(
        IReadOnlyList<SelectionRange> ranges, int rowCount, int columnCount)
    {
        // What each edge changes: the ranges that end there leave before those that start there enter, since
        // neither covers the other's band.
        var changes = new SortedDictionary<int, (List<SelectionRange> Leaving, List<SelectionRange> Entering)>();
        (List<SelectionRange> Leaving, List<SelectionRange> Entering) ChangesAt(int edge)
        {
            if (!changes.TryGetValue(edge, out var there))
                changes[edge] = there = ([], []);
            return there;
        }
        foreach (var range in ranges)
        {
            var top = Math.Clamp(range.TopRow, 0, rowCount);
            var bottom = Math.Clamp(range.TopRow + range.RowCount, 0, rowCount);
            if (top < bottom)
            {
                ChangesAt(top).Entering.Add(range);
                ChangesAt(bottom).Leaving.Add(range);
            }
        }
        // How many of the ranges over the band cover each column, and the band's columns in order, kept from
        // band to band while no column joins or leaves them.
        var covering = new Dictionary<int, int>();
        int[]? columns = null;
        void Cover(SelectionRange range, int by)
        {
            var right = Math.Min(range.LeftColumn + range.ColumnCount, columnCount);
            for (var column = Math.Max(range.LeftColumn, 0); column < right; column++)
            {
                var covered = covering.TryGetValue(column, out var before);
                var after = before + by;
                if (after == 0)
                    covering.Remove(column);
                else
                    covering[column] = after;
                if (!covered || after == 0)
                    columns = null;
            }
        }
        // The edge before this one, and the columns covered from it to this one: none where no range covers them.
        int? bandTop = null;
        int[]? bandColumns = null;
        foreach (var (edge, (leaving, entering)) in changes)
        {
            if (bandTop is { } top && bandColumns is not null)
                yield return (top, edge, bandColumns);
            foreach (var range in leaving)
                Cover(range, -1);
            foreach (var range in entering)
                Cover(range, 1);
            bandTop = edge;
            bandColumns = null;
            if (covering.Count > 0)
            {
                columns ??= [.. covering.Keys.Order()];
                // Each band is handed columns of its own: a caller may keep or write to what it was handed.
                bandColumns = [.. columns];
            }
        }
    }
}
