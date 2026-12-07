using System.Globalization;
using System.Text.Json.Nodes;
using ExGrid.CultureTable;
using Xunit;

namespace ExGrid.Data.Tests;

/// <summary>
/// The Culture Table (ADR-0510): what the family reads for a Held Culture is <c>tests/cases/data/held-cultures.json</c>,
/// member by member, whatever ICU the machine these tests run on holds, and whatever the culture object it was handed
/// holds. <c>packages/pivot-engine/test/culture-table.test.ts</c> holds the Script Core's copy to the same file.
/// </summary>
public class HeldCultureTests
{
    private static readonly JsonObject Table =
        JsonNode.Parse(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "cases", "data", "held-cultures.json")))!.AsObject();

    private static JsonObject Cultures => Table["cultures"]!.AsObject();

    public static TheoryData<string> Names => new(HeldCultures.Names);

    [Fact] // ADR-0510: the Held Cultures are the ones the table names, and the table says what it was written from
    public void The_Held_Cultures_are_the_tables()
    {
        Assert.Equal(Cultures.Select(c => c.Key).Where(name => name != "invariant").Order(StringComparer.Ordinal), HeldCultures.Names);
        Assert.Equal($"{(string?)Table["source"]!["runtime"]} on ICU {(string?)Table["source"]!["icu"]}", HeldCultures.Source);
        Assert.True(HeldCultures.Holds("de-ch"));
        Assert.False(HeldCultures.Holds("is-IS"));
        Assert.False(HeldCultures.Holds(""));
    }

    [Theory] // ADR-0510: a Held Culture is read as the table holds it, every member, on every machine
    [MemberData(nameof(Names))]
    public void A_Held_Culture_is_read_as_the_table_holds_it(string name)
    {
        var read = CultureEntry.Of(HeldCultures.Of(CultureInfo.GetCultureInfo(name)));
        var held = Cultures[name]!.AsObject();

        var differing = new List<string>();
        foreach (var part in new[] { "number", "date" })
        {
            foreach (var (member, value) in held[part]!.AsObject())
            {
                // .NET lets no one set an era's name, so it stays the machine's; the table holds it for the Script Core.
                if (member == "era") continue;
                if (!JsonNode.DeepEquals(value, read[part]![member]))
                    differing.Add($"{part}.{member}: {read[part]![member]?.ToJsonString()} where the table holds {value?.ToJsonString()}");
            }
        }
        Assert.True(differing.Count == 0, $"{name} is not read as the table holds it. " + string.Join("; ", differing));
    }

    [Fact] // ADR-0510: the table's invariant entry is .NET's InvariantCulture, which the C# side reads as it is
    public void The_tables_invariant_entry_is_dotnets()
    {
        Assert.True(JsonNode.DeepEquals(Cultures["invariant"], CultureEntry.Of(CultureInfo.InvariantCulture)));
        Assert.Same(CultureInfo.InvariantCulture, HeldCultures.Of(CultureInfo.InvariantCulture));
    }

    /// <summary>de-CH with the three members ICU 78 (CLDR 48) changed or a Consumer might: made by hand, so the test asks the same everywhere.</summary>
    private static CultureInfo SwissGermanChanged()
    {
        var culture = (CultureInfo)CultureInfo.GetCultureInfo("de-CH").Clone();
        culture.NumberFormat.NumberGroupSeparator = "'";
        culture.NumberFormat.CurrencyDecimalDigits = 0;
        culture.DateTimeFormat.ShortDatePattern = "yyyy/MM/dd";
        return culture;
    }

    [Fact] // ADR-0510: a Held Culture is read by its name, whatever the object given holds
    public void A_Held_Culture_is_read_by_its_name()
    {
        var read = HeldCultures.Of(SwissGermanChanged());

        Assert.Equal("de-CH", read.Name);
        Assert.True(read.IsReadOnly);
        Assert.Equal("1\u2019234\u2019567.50", 1234567.5.ToString("N2", read));
        Assert.Equal("05.03.2026", new DateTime(2026, 3, 5).ToString("d", read));
        Assert.Same(HeldCultures.Of(CultureInfo.GetCultureInfo("de-CH")), read);
        Assert.Same(read, HeldCultures.Of(read));
        Assert.Equal(CultureInfo.GetCultureInfo("de-CH"), read);
    }

    [Fact] // ADR-0510: a culture the table does not hold, and one given another calendar, is answered as it was given
    public void Any_other_culture_is_answered_as_given()
    {
        var icelandic = (CultureInfo)CultureInfo.GetCultureInfo("is-IS").Clone();
        icelandic.NumberFormat.NumberGroupSeparator = "'";
        var japaneseEras = (CultureInfo)CultureInfo.GetCultureInfo("ja-JP").Clone();
        japaneseEras.DateTimeFormat.Calendar = new JapaneseCalendar();

        Assert.Same(icelandic, HeldCultures.Of(icelandic));
        Assert.Same(japaneseEras, HeldCultures.Of(japaneseEras));
        Assert.Same(CultureInfo.GetCultureInfo("th-TH"), HeldCultures.Of(CultureInfo.GetCultureInfo("th-TH")));
    }

    [Fact] // ADR-0510: the table's patterns and names are what .NET then writes with, a month in its genitive included
    public void Dotnet_writes_with_the_tables_conventions()
    {
        var day = new DateTime(2026, 3, 5, 14, 7, 9);

        Assert.Equal("Donnerstag, 5. M\u00E4rz 2026", day.ToString("D", HeldCultures.Of(CultureInfo.GetCultureInfo("de-DE"))));
        Assert.Equal("5 marca", day.ToString("d MMMM", HeldCultures.Of(CultureInfo.GetCultureInfo("pl-PL"))));
        Assert.Equal("marzec", day.ToString("MMMM", HeldCultures.Of(CultureInfo.GetCultureInfo("pl-PL"))));
        Assert.Equal("2026/03/05 14:07:09", day.ToString("G", HeldCultures.Of(CultureInfo.GetCultureInfo("ja-JP"))));
        Assert.Equal("1\u00A0234,50 Ft", 1234.5.ToString("C", HeldCultures.Of(CultureInfo.GetCultureInfo("hu-HU"))));
        Assert.Equal("-12,5 %", (-0.125).ToString("P1", HeldCultures.Of(CultureInfo.GetCultureInfo("de-DE"))));
    }

    [Fact] // ADR-0510: a format code writes a Held Culture's number and date from the table, whatever the object given holds
    public void A_format_code_writes_from_the_table()
    {
        Assert.True(FormatCode.TryParse("#,##0.00", out var number, out var why), why);
        Assert.True(FormatCode.TryParse("d mmmm yyyy", out var date, out why), why);

        Assert.Equal("1\u2019234\u2019567.50", number.Format(1234567.5, SwissGermanChanged()));
        Assert.Equal("5 M\u00E4rz 2026", date.Format(new DateTime(2026, 3, 5), SwissGermanChanged()));
    }

    [Fact] // ADR-0510 / ADR-0064: a CSV column reads a Held Culture's numbers with the table's separators
    public void A_csv_column_reads_with_the_tables_separators()
    {
        var reading = new Csv.NumberReading(new CsvColumn("V", SnapshotKind.Decimal) { Culture = SwissGermanChanged() }, CsvEncoding.Utf8);

        Assert.Equal("\u2019", reading.ThousandsText);
        Assert.Equal(".", reading.PointText);
    }
}
