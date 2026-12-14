namespace ExGrid.Chrome;

/// <summary>
/// The words of the Column width form (ADR-0581), which <see cref="GridCommandIds.ColumnWidth"/> opens, by id:
/// the ids <c>ExGrid.CommandLabel</c> and a Chrome's <see cref="IGridChrome.Words"/> are asked for, with
/// <see cref="BuiltInCommandLabels"/> the English beneath.
/// </summary>
public static class ColumnWidthLabelIds
{
    /// <summary>Where <see cref="Title"/> holds the column's header.</summary>
    public const string ColumnPlaceholder = "{column}";

    /// <summary>Where <see cref="OutOfRange"/> holds the least width the column takes.</summary>
    public const string MinPlaceholder = "{min}";

    /// <summary>Where <see cref="OutOfRange"/> holds the greatest width the form takes.</summary>
    public const string MaxPlaceholder = "{max}";

    /// <summary>The form's accessible name, holding <see cref="ColumnPlaceholder"/>.</summary>
    public const string Title = "column-width-title";

    /// <summary>The width field's label.</summary>
    public const string Field = "column-width-field";

    /// <summary>The button that applies the typed width.</summary>
    public const string Apply = "column-width-apply";

    /// <summary>The button that closes the form and changes nothing.</summary>
    public const string Cancel = "column-width-cancel";

    /// <summary>The refusal of a width that is not a whole number between <see cref="MinPlaceholder"/> and
    /// <see cref="MaxPlaceholder"/>, shown under the field and announced.</summary>
    public const string OutOfRange = "column-width-out-of-range";
}
