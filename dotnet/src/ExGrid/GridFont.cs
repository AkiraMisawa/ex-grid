namespace ExGrid;

/// <summary>
/// The font a grid paints its cells in, any size and any family (ADR-0630): a part given beats the Wrapper's, which
/// beats the Density's size and the stylesheet's family. A grid given one has the browser measure the font's glyphs
/// once per size, family and document, and judges <c>####</c> by what it paints. The size is held to the row and the
/// header: text whose line, the size times 1.2, is taller than either is refused.
/// </summary>
public sealed record GridFont
{
    /// <summary>A font of <paramref name="sizePx"/> in <paramref name="family"/>, either left to the Wrapper and the
    /// Density where null. A size that is not a finite, positive number of pixels, and a family that is blank or holds
    /// a character that would end the CSS declaration it is written in, are refused.</summary>
    public GridFont(double? sizePx = null, string? family = null)
    {
        if (sizePx is { } size && (!double.IsFinite(size) || size <= 0))
            throw new ArgumentOutOfRangeException(nameof(sizePx), size, "A font size is a finite, positive number of pixels (ADR-0630).");
        if (family is not null)
            CheckFamily(family, nameof(family));
        SizePx = sizePx;
        Family = family;
    }

    /// <summary>The cell text's size in CSS pixels, or null for the Density's.</summary>
    public double? SizePx { get; }

    /// <summary>A CSS <c>font-family</c> list, or null for the Wrapper's, then the stylesheet's
    /// <c>system-ui, sans-serif</c>.</summary>
    public string? Family { get; }

    /// <summary>Refuses a family the grid may not write on its root (ADR-0630).</summary>
    internal static void CheckFamily(string family, string name)
    {
        if (string.IsNullOrWhiteSpace(family) || family.AsSpan().IndexOfAny(";{}<>\\") >= 0 || family.Any(char.IsControl))
            throw new ArgumentException($"A font family is a CSS font-family list, not \"{family}\" (ADR-0630).", name);
    }
}

/// <summary>A face of a grid's <see cref="GridFont"/> that failed to load (ADR-0630 section 4): the grid stays on the
/// face the browser paints instead, measured, and says nothing itself.</summary>
/// <param name="SizePx">The size the grid resolved.</param>
/// <param name="FontFamily">The family list the grid resolved.</param>
/// <param name="Family">The family whose face failed, unquoted and in lower case.</param>
public sealed record GridFontProblem(double SizePx, string FontFamily, string Family);
