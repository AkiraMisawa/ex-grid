using ExGrid.Columns;

namespace ExGrid;

/// <summary>
/// What a Wrapper hands down to every grid inside it (ADR-0030): the glyph widths of
/// the font its Theme sets, per class (ADR-0016) — stated at the size they were measured — and,
/// optionally, the Density its own density word maps onto. Cascaded, never passed:
/// the metrics-bearing obligation of ADR-0027 says whoever sets <c>--ex-font-family</c>
/// owes new Cell Metrics, and a Wrapper sets the font on an element <em>outside</em>
/// the grid, where it cannot reach the grid's parameters. Splitting the obligation
/// across two components — the font on one, the widths typed by hand on the other —
/// is how a Roboto grid ends up measured in <c>system-ui</c> widths, quietly. This
/// object keeps font and widths in the same hand.
///
/// <para>Precedence is ADR-0028's, one rung lower: an explicit parameter on the grid
/// beats this object, per value; this object beats the preset. The widths are scaled
/// to the resolved font size, so one measurement serves every preset; the padding is
/// the preset's own, because it is layout, not type.</para>
///
/// <para>A Consumer's CSS-only minimal Wrapper may cascade one just the same — the
/// type is the core's and knows no design system.</para>
/// </summary>
public sealed record GridPresentationDefaults
{
    /// <summary>The three glyph widths of the Theme's font, measured at
    /// <paramref name="fontSizePx"/>, and optionally the Density, hover band and Row
    /// Stripes the Wrapper's own words map onto — null leaves each to the grid. Widths the
    /// Cell Metrics would refuse are refused here, where they were written. Without bold
    /// widths, a bold cell is charged the Cell Metrics' allowance over these
    /// (<see cref="CellTextMetrics.BoldWidthAllowance"/>); without other widths, a glyph of
    /// the other class is charged its allowance over the digit
    /// (<see cref="CellTextMetrics.OtherWidthAllowance"/>).</summary>
    public GridPresentationDefaults(
        double wideWidthPx, double digitWidthPx, double narrowWidthPx, double fontSizePx,
        GridDensity? density = null, bool? highlightHoverRow = null, bool? stripeRows = null)
        : this(wideWidthPx, digitWidthPx, narrowWidthPx, fontSizePx,
            wideWidthPx * CellTextMetrics.BoldWidthAllowance, digitWidthPx * CellTextMetrics.BoldWidthAllowance,
            narrowWidthPx * CellTextMetrics.BoldWidthAllowance, density, highlightHoverRow, stripeRows)
    {
    }

    /// <summary>The three glyph widths of the Theme's font, and the same three measured at the
    /// bold weight (ADR-0050, item 15), all at <paramref name="fontSizePx"/> — supplying them is
    /// the Wrapper's metrics-bearing obligation, as the regular widths are (ADR-0030) — and
    /// optionally the Density, hover band and Row Stripes, as the other form takes them. A glyph
    /// of the other class is charged its allowance over the digit
    /// (<see cref="CellTextMetrics.OtherWidthAllowance"/>).</summary>
    public GridPresentationDefaults(
        double wideWidthPx, double digitWidthPx, double narrowWidthPx, double fontSizePx,
        double boldWideWidthPx, double boldDigitWidthPx, double boldNarrowWidthPx,
        GridDensity? density = null, bool? highlightHoverRow = null, bool? stripeRows = null)
        : this(wideWidthPx, digitWidthPx, narrowWidthPx, fontSizePx,
            boldWideWidthPx, boldDigitWidthPx, boldNarrowWidthPx,
            digitWidthPx * CellTextMetrics.OtherWidthAllowance, boldDigitWidthPx * CellTextMetrics.OtherWidthAllowance,
            density, highlightHoverRow, stripeRows)
    {
    }

    /// <summary>Every class the estimate charges, measured in the Theme's font at
    /// <paramref name="fontSizePx"/> (ADR-0016; ticket 83): the three glyph widths and the
    /// same three at the bold weight, as the other form takes them, and the other class —
    /// the widest glyph outside the measured classes the formats emit, letters included —
    /// at the regular and the bold weight. Optionally the Density, hover band and Row
    /// Stripes, as the other forms take them, and the font's <paramref name="glyphWidths"/>:
    /// letters and currency signs charged their own widths, scaled to the resolved font size
    /// from the size the table was measured at.</summary>
    public GridPresentationDefaults(
        double wideWidthPx, double digitWidthPx, double narrowWidthPx, double fontSizePx,
        double boldWideWidthPx, double boldDigitWidthPx, double boldNarrowWidthPx,
        double otherWidthPx, double boldOtherWidthPx,
        GridDensity? density = null, bool? highlightHoverRow = null, bool? stripeRows = null,
        GlyphWidthTable? glyphWidths = null)
    {
        if (!double.IsFinite(fontSizePx) || fontSizePx <= 0)
        {
            throw new ArgumentOutOfRangeException(nameof(fontSizePx), fontSizePx,
                "The size the widths were measured at is a finite, positive number of pixels.");
        }
        // The same rules the metrics themselves enforce, checked at construction so a
        // bad measurement fails where it was written rather than in a grid far away.
        _ = new CellTextMetrics(wideWidthPx, digitWidthPx, narrowWidthPx, 2 * digitWidthPx, 0,
            boldWideWidthPx, boldDigitWidthPx, boldNarrowWidthPx, otherWidthPx, boldOtherWidthPx);

        WideWidthPx = wideWidthPx;
        DigitWidthPx = digitWidthPx;
        NarrowWidthPx = narrowWidthPx;
        BoldWideWidthPx = boldWideWidthPx;
        BoldDigitWidthPx = boldDigitWidthPx;
        BoldNarrowWidthPx = boldNarrowWidthPx;
        OtherWidthPx = otherWidthPx;
        BoldOtherWidthPx = boldOtherWidthPx;
        GlyphWidths = glyphWidths;
        FontSizePx = fontSizePx;
        Density = density;
        HighlightHoverRow = highlightHoverRow;
        StripeRows = stripeRows;
    }

    /// <summary>The family the Wrapper's stylesheet sets as <c>--ex-font-family</c>, or null where it sets none: what a
    /// grid given a <see cref="GridFont"/> with no family of its own measures and paints (ADR-0630).</summary>
    public string? FontFamily
    {
        get;
        init
        {
            if (value is not null)
                GridFont.CheckFamily(value, nameof(FontFamily));
            field = value;
        }
    }

    /// <summary>What <c>%</c> costs — the widest glyph of the wide class (ADR-0016).</summary>
    public double WideWidthPx { get; }

    /// <summary>A tabular digit.</summary>
    public double DigitWidthPx { get; }

    /// <summary>The widest separator.</summary>
    public double NarrowWidthPx { get; }

    /// <summary>The wide class at the bold weight (ADR-0050, item 15).</summary>
    public double BoldWideWidthPx { get; }

    /// <summary>A tabular digit at the bold weight.</summary>
    public double BoldDigitWidthPx { get; }

    /// <summary>The widest separator at the bold weight.</summary>
    public double BoldNarrowWidthPx { get; }

    /// <summary>The other class: the widest glyph outside the measured classes (ADR-0016;
    /// ticket 83).</summary>
    public double OtherWidthPx { get; }

    /// <summary>The other class at the bold weight.</summary>
    public double BoldOtherWidthPx { get; }

    /// <summary>The font's letters and currency signs at their own widths (ticket 83), or null
    /// to charge them the other class.</summary>
    public GlyphWidthTable? GlyphWidths { get; }

    /// <summary>The font size the widths are true at.</summary>
    public double FontSizePx { get; }

    /// <summary>The preset a Wrapper's density word maps onto, or null to leave the
    /// grid's own default (Compact) in charge.</summary>
    public GridDensity? Density { get; }

    /// <summary>The hover band's switch, where a design system's own word for it —
    /// <c>Hover</c> on every Material table — is set on the Wrapper's element rather
    /// than on the grid. Null leaves the grid's default (off); an explicit parameter
    /// on the grid still wins (ADR-0029: the band's contract is its token and the
    /// parameter that turns it on).</summary>
    public bool? HighlightHoverRow { get; }

    /// <summary>Row Stripes, where a design system's word for them — <c>Striped</c> on a
    /// Material table — is set on the Wrapper's element (ADR-0038). Null leaves the grid's
    /// default (off); an explicit parameter on the grid still wins.</summary>
    public bool? StripeRows { get; }

    /// <summary>
    /// The metrics at the size the grid resolved — the widths scaled linearly from
    /// <see cref="FontSizePx"/>, which is how the Excel preset's 12px set was derived
    /// from the 14px measurement (ADR-0028) — with the preset's own padding. The
    /// full-width class is the resolved font size itself (ADR-0016).
    /// </summary>
    internal CellTextMetrics CellMetricsAt(double fontSizePx, double cellHorizontalPaddingPx)
    {
        if (!double.IsFinite(fontSizePx) || fontSizePx <= 0)
        {
            throw new ArgumentOutOfRangeException(nameof(fontSizePx), fontSizePx,
                "A font size is a finite, positive number of pixels.");
        }
        var scale = fontSizePx / FontSizePx;
        // Full-width is the em, not a measurement to scale: it is the resolved size.
        return new CellTextMetrics(
            WideWidthPx * scale, DigitWidthPx * scale, NarrowWidthPx * scale,
            Math.Max(fontSizePx, DigitWidthPx * scale), cellHorizontalPaddingPx,
            BoldWideWidthPx * scale, BoldDigitWidthPx * scale, BoldNarrowWidthPx * scale,
            OtherWidthPx * scale, BoldOtherWidthPx * scale)
            .WithGlyphWidths(GlyphWidths, fontSizePx);
    }
}
