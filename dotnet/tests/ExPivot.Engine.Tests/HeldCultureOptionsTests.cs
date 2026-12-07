using System.Globalization;
using ExGrid.Data;
using Xunit;

namespace ExPivot.Engine.Tests;

/// <summary>
/// A report's culture is a Held Culture read from the family's Culture Table (ADR-0510): what the engine formats with
/// is the table's, whatever the machine's ICU or the <see cref="CultureInfo"/> given holds. The table itself is held to
/// its file by <c>ExGrid.Data.Tests</c>' <c>HeldCultureTests</c>.
/// </summary>
public class HeldCultureOptionsTests
{
    [Fact] // ADR-0510: PivotOptions reads a Held Culture by its name, and answers the culture it reads
    public void The_options_culture_is_the_tables()
    {
        var given = (CultureInfo)CultureInfo.GetCultureInfo("de-CH").Clone();
        given.NumberFormat.NumberGroupSeparator = "'";
        given.NumberFormat.CurrencyDecimalDigits = 0;

        var options = new PivotOptions { Culture = given };

        Assert.Same(HeldCultures.Of(CultureInfo.GetCultureInfo("de-CH")), options.Culture);
        Assert.Equal("\u2019", options.Culture.NumberFormat.NumberGroupSeparator);
        Assert.Equal(2, options.Culture.NumberFormat.CurrencyDecimalDigits);
        Assert.Same(options.Culture, (options with { Label = _ => null }).Culture);
        Assert.Same(CultureInfo.InvariantCulture, PivotOptions.Default.Culture);
    }

    [Fact] // ADR-0510: a report's settings name the culture, and the culture read from them is the table's
    public void A_reports_settings_read_the_tables_culture()
    {
        var settings = PivotReportSettings.From(new PivotOptions { Culture = CultureInfo.GetCultureInfo("hu-HU") });

        Assert.Equal("hu-HU", settings.CultureName);
        Assert.Same(HeldCultures.Of(CultureInfo.GetCultureInfo("hu-HU")), settings.ToOptions().Culture);
    }
}
