namespace ExGrid;

/// <summary>
/// A Grid Source that hands the grid its Pinned Rows wherever its Window stands (ADR-0600, section 6): the result's
/// first and last rows, which the grid holds at the Viewport's edges while the others scroll between them. The grid
/// tells it how many it holds, and reads each row it does not find in the Window in <see cref="PinnedRows"/>. A row
/// not yet in hand is left out, and the grid paints a Placeholder for it as it does for a row on its way. A grid
/// given Pinned Rows over a source that is not one refuses them by name.
/// <para><see cref="InMemoryGridSource{TRow}"/> is one, whose Window holds every row, and
/// <see cref="FetchingGridSource{TRow}"/> is one, which fetches the rows its Window does not hold.</para>
/// </summary>
/// <typeparam name="TRow">The row type.</typeparam>
public interface IPinnedRowsSource<TRow>
{
    /// <summary>The grid holds the result's first <paramref name="leading"/> and last <paramref name="trailing"/>
    /// rows at the Viewport's edges; told again whenever either changes, and when the grid takes the source. Counts
    /// below 0 are refused.</summary>
    /// <param name="leading">How many of the result's first rows the grid holds under the header.</param>
    /// <param name="trailing">How many of the result's last rows the grid holds at the bottom edge.</param>
    void OnPinnedRowsChanged(int leading, int trailing);

    /// <summary>The Pinned Rows in hand that the Window may not hold, each at its place in the result; a row the
    /// Window holds as well may be left out, and is the same row. <see cref="IGridSource{TRow}.StateChanged"/> is
    /// raised when this changes.</summary>
    IReadOnlyList<GridPinnedRow<TRow>> PinnedRows { get; }
}

/// <summary>A Pinned Row a source hands the grid, at its place in the result (ADR-0600).</summary>
/// <param name="Position">Where the row stands in the result.</param>
/// <param name="Row">The row.</param>
/// <typeparam name="TRow">The row type.</typeparam>
public readonly record struct GridPinnedRow<TRow>(int Position, TRow Row);
