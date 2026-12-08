using System.Globalization;
using System.Reflection;
using System.Text.Json.Nodes;
using ExGrid.CultureTable;
using Xunit;

namespace ExGrid.Data.Tests;

/// <summary>
/// A Consumer's own conventions for a Held Culture (ADR-0511), held to <c>tests/cases/data/culture-conventions.json</c>,
/// which <c>packages/data/test/culture-conventions.test.ts</c> holds the Script Cores to: the two platforms write
/// the same name for the same conventions, read the same culture from it, and refuse the same ones.
/// </summary>
public class CultureConventionsTests
{
    private static readonly JsonObject File_ =
        JsonNode.Parse(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "cases", "data", "culture-conventions.json")))!.AsObject();

    private static readonly JsonObject Table =
        JsonNode.Parse(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "cases", "data", "held-cultures.json")))!["cultures"]!.AsObject();

    private const string Swiss = "de-CH-x-exgrid-pmrg45ln-mjsxeir2-pmrgo4tp-ovyceorc-e4rh27i";

    private static TheoryData<string> NamesOf(string list) => new(File_[list]!.AsArray().Select(each => (string)each!["name"]!));

    public static TheoryData<string> Written => NamesOf("written");
    public static TheoryData<string> Read => NamesOf("read");
    public static TheoryData<string> Refused => NamesOf("refused");
    public static TheoryData<string> RefusedNames => NamesOf("refusedNames");

    private static JsonObject Case(string list, string name) =>
        File_[list]!.AsArray().Single(each => (string)each!["name"]! == name)!.AsObject();

    /// <summary>The culture a case names as a Script Core would: a name, or <c>invariant</c>.</summary>
    private static CultureInfo CultureOf(string locale) => locale == "invariant" ? CultureInfo.InvariantCulture : HeldCultures.Named(locale);

    /// <summary>
    /// A case's conventions as C#'s types hold them, each member found by its name whatever its case, or
    /// <see langword="null"/> where they cannot: a part or a member the types do not have, or a value of another kind,
    /// which C# refuses when it is compiled.
    /// </summary>
    private static CultureConventions? Typed(JsonObject conventions)
    {
        static object? Part(Type type, JsonNode? given)
        {
            if (given is not JsonObject members) return null;
            var part = Activator.CreateInstance(type)!;
            foreach (var (name, value) in members)
            {
                var property = type.GetProperty(name, BindingFlags.Public | BindingFlags.Instance | BindingFlags.IgnoreCase);
                if (property is null) return null;
                var kind = Nullable.GetUnderlyingType(property.PropertyType) ?? property.PropertyType;
                object? held = value switch
                {
                    JsonValue text when kind == typeof(string) && text.TryGetValue<string>(out var s) => s,
                    JsonValue whole when kind == typeof(int) && whole.TryGetValue<int>(out var i) => i,
                    JsonValue whole when kind.IsEnum && whole.TryGetValue<int>(out var i) => Enum.ToObject(kind, i),
                    JsonArray list when kind == typeof(IReadOnlyList<int>) && list.All(each => each is JsonValue v && v.TryGetValue<int>(out _)) => list.Select(each => (int)each!).ToArray(),
                    JsonArray list when kind == typeof(IReadOnlyList<string>) && list.All(each => each is JsonValue v && v.TryGetValue<string>(out _)) => list.Select(each => (string)each!).ToArray(),
                    _ => null,
                };
                if (held is null) return null;
                property.SetValue(part, held);
            }
            return part;
        }

        if (conventions.Any(part => part.Key is not ("number" or "date"))) return null;
        var number = Part(typeof(NumberConventions), conventions["number"]);
        var date = Part(typeof(DateConventions), conventions["date"]);
        if ((conventions["number"] is not null && number is null) || (conventions["date"] is not null && date is null)) return null;
        return new() { Number = (NumberConventions?)number, Date = (DateConventions?)date };
    }

    [Theory] // ADR-0511: both platforms write the same name for the same conventions, and read the same culture from it
    [MemberData(nameof(Written))]
    public void Conventions_are_written_as_the_name_the_case_holds_and_read_from_it(string name)
    {
        var given = Case("written", name);
        var expected = (string)given["is"]!;
        var conventions = Typed(given["conventions"]!.AsObject());
        Assert.NotNull(conventions);

        var culture = HeldCultures.With(CultureOf((string)given["culture"]!), conventions);
        Assert.Equal(expected, HeldCultures.NameOf(culture));
        Assert.Same(culture, HeldCultures.Of(HeldCultures.Named(expected)));
        Assert.Same(culture, HeldCultures.Of(culture));
        Assert.True(culture.IsReadOnly);

        if (given["reads"] is not JsonObject reads) return;
        var read = CultureEntry.Of(culture);
        var differing = new List<string>();
        foreach (var (part, members) in reads)
        {
            foreach (var (member, value) in members!.AsObject())
            {
                if (!JsonNode.DeepEquals(value, read[part]![member]))
                    differing.Add($"{part}.{member}: {read[part]![member]?.ToJsonString()} where the case holds {value?.ToJsonString()}");
            }
        }
        Assert.True(differing.Count == 0, string.Join("; ", differing));
    }

    [Theory] // ADR-0511: a name is read in any case, and the culture names itself as the name is written
    [MemberData(nameof(Read))]
    public void A_name_is_read_in_any_case(string name)
    {
        var given = Case("read", name);
        var culture = HeldCultures.Named((string)given["locale"]!);
        Assert.Equal((string)given["is"]!, HeldCultures.NameOf(culture));
        Assert.Same(culture, HeldCultures.Named((string)given["is"]!));
    }

    [Theory] // ADR-0511 section 3: what is refused is refused on both platforms, naming the member
    [MemberData(nameof(Refused))]
    public void Conventions_both_platforms_refuse(string name)
    {
        var given = Case("refused", name);
        var because = (string)given["because"]!;
        var conventions = Typed(given["conventions"]!.AsObject());
        // What C#'s types cannot hold, the compiler refuses; the same conventions carried in a name are refusedNames'.
        if (conventions is null) return;

        var locale = (string)given["culture"]!;
        var culture = locale == "invariant" ? CultureInfo.InvariantCulture : CultureInfo.GetCultureInfo(locale);
        var refused = Assert.Throws<ArgumentException>(() => HeldCultures.With(culture, conventions));
        Assert.Contains(because, refused.Message, StringComparison.Ordinal);
    }

    [Fact] // ADR-0511: the cases C#'s types cannot hold are the ones about a kind or a name, and no other
    public void Only_a_wrong_kind_or_an_unknown_name_is_left_to_the_compiler()
    {
        var left = File_["refused"]!.AsArray().Where(each => Typed(each!["conventions"]!.AsObject()) is null).Select(each => (string)each!["name"]!);
        Assert.Equal(
        [
            "ADR-0511: a count of decimal places that is not whole",
            "ADR-0511: a text where a number is",
            "ADR-0511: a number where a text is",
            "ADR-0511: a text where a list is",
            "ADR-0511: a member the table does not have",
            "ADR-0511: the era's name, which .NET lets no one set",
            "ADR-0511: a part the table does not have",
            "ADR-0511: a part that is not an object",
        ], left);
    }

    [Theory] // ADR-0511: a name that is not the one written for what it holds is refused
    [MemberData(nameof(RefusedNames))]
    public void A_name_neither_platform_reads(string name)
    {
        var given = Case("refusedNames", name);
        var refused = Assert.Throws<ArgumentException>(() => HeldCultures.Named((string)given["locale"]!));
        Assert.Contains((string)given["because"]!, refused.Message, StringComparison.Ordinal);
    }

    [Fact] // ADR-0511: what is not given is the table's, every member
    public void What_is_not_given_is_the_tables()
    {
        var culture = HeldCultures.With(CultureInfo.GetCultureInfo("de-CH"), new() { Number = new() { Group = "'" } });
        var read = CultureEntry.Of(culture);
        var held = Table["de-CH"]!.DeepClone().AsObject();
        held["number"]!["group"] = "'";
        // .NET lets no one set an era's name, so it is the machine's with conventions as without.
        read["date"]!.AsObject().Remove("era");
        held["date"]!.AsObject().Remove("era");
        Assert.True(JsonNode.DeepEquals(held, read), read.ToJsonString());
        Assert.Equal("1'234'567.50", 1234567.5m.ToString("N2", culture));
        Assert.Equal("1’234’567.50", 1234567.5m.ToString("N2", HeldCultures.Of(CultureInfo.GetCultureInfo("de-CH"))));
    }

    [Fact] // ADR-0511 section 2: .NET reads such a culture as the Held Culture, and it writes itself as the name that carries the conventions
    public void A_culture_with_conventions_is_its_Held_Culture_to_dotnet()
    {
        var plain = CultureInfo.GetCultureInfo("de-CH");
        var culture = HeldCultures.With(plain, new() { Number = new() { Group = "'" } });
        Assert.Equal("de-CH", culture.Name);
        Assert.Equal(Swiss, culture.ToString());
        Assert.Equal(plain.CompareInfo, culture.CompareInfo);
        Assert.Equal(plain.TextInfo.ToUpper("straße"), culture.TextInfo.ToUpper("straße"));
        Assert.Equal(plain.Parent, culture.Parent);
        // Two cultures with different conventions are not one key, and neither is the plain culture.
        var other = HeldCultures.With(plain, new() { Number = new() { Group = " " } });
        Assert.NotEqual(culture, other);
        Assert.False(culture.Equals(plain));
        Assert.Equal(culture, HeldCultures.With(CultureInfo.GetCultureInfo("DE-ch"), new() { Number = new() { Group = "'" } }));
        // Asked directly, .NET drops the conventions, which is why Named exists.
        Assert.Equal("de-CH", CultureInfo.GetCultureInfo(Swiss).Name);
        Assert.Equal("’", CultureInfo.GetCultureInfo(Swiss) is var dropped ? HeldCultures.Of(dropped).NumberFormat.NumberGroupSeparator : "");
    }

    [Fact] // ADR-0511 section 2: a clone is read with the conventions With was given, whatever was changed on it
    public void A_clone_is_read_with_the_conventions_it_was_made_with()
    {
        var culture = HeldCultures.With(CultureInfo.GetCultureInfo("de-CH"), new() { Number = new() { Group = "'" } });
        var clone = (CultureInfo)culture.Clone();
        clone.NumberFormat.NumberGroupSeparator = "x";
        clone.DateTimeFormat.ShortDatePattern = "yyyy/MM/dd";
        Assert.Same(culture, HeldCultures.Of(clone));
        Assert.Equal(Swiss, HeldCultures.NameOf(clone));
        Assert.Same(culture, HeldCultures.Of(CultureInfo.ReadOnly(clone)));
    }

    [Fact] // ADR-0511: conventions with no member answer the Held Culture as Of does, and a null argument is refused
    public void Conventions_with_no_member_are_the_Held_Culture()
    {
        var plain = CultureInfo.GetCultureInfo("de-CH");
        Assert.Same(HeldCultures.Of(plain), HeldCultures.With(plain, new()));
        Assert.Same(HeldCultures.Of(plain), HeldCultures.With(plain, new() { Number = new(), Date = new() }));
        Assert.Equal("de-CH", HeldCultures.NameOf(plain));
        Assert.Equal("", HeldCultures.NameOf(CultureInfo.InvariantCulture));
        Assert.Equal(CultureInfo.InvariantCulture, HeldCultures.Named(""));
        Assert.Same(plain, HeldCultures.Named("de-CH"));
        Assert.Throws<ArgumentNullException>(() => HeldCultures.With(null!, new()));
        Assert.Throws<ArgumentNullException>(() => HeldCultures.With(plain, null!));
        Assert.Throws<ArgumentNullException>(() => HeldCultures.NameOf(null!));
        Assert.Throws<ArgumentNullException>(() => HeldCultures.Named(null!));
    }

    [Fact] // ADR-0511 section 3: an unpaired surrogate, an enum outside its values and another calendar are refused
    public void What_only_dotnet_can_be_given_is_refused_too()
    {
        var plain = CultureInfo.GetCultureInfo("de-CH");
        var surrogate = Assert.Throws<ArgumentException>(() => HeldCultures.With(plain, new() { Number = new() { NaN = "n\uD800a" } }));
        Assert.Contains("number.nan must not hold a control character or an unpaired surrogate", surrogate.Message, StringComparison.Ordinal);
        Assert.StartsWith("de-CH-x-exgrid-", HeldCultures.NameOf(HeldCultures.With(plain, new() { Number = new() { NaN = "\U0001F6AB" } })), StringComparison.Ordinal);

        var day = Assert.Throws<ArgumentException>(() => HeldCultures.With(plain, new() { Date = new() { FirstDayOfWeek = (DayOfWeek)7 } }));
        Assert.Contains("date.firstDayOfWeek must be a whole number from 0 to 6", day.Message, StringComparison.Ordinal);

        var japanese = (CultureInfo)CultureInfo.GetCultureInfo("ja-JP").Clone();
        japanese.DateTimeFormat.Calendar = new JapaneseCalendar();
        var calendar = Assert.Throws<ArgumentException>(() => HeldCultures.With(japanese, new() { Number = new() { Group = " " } }));
        Assert.Contains("another calendar than the Gregorian", calendar.Message, StringComparison.Ordinal);
    }

    [Fact] // ADR-0511: a reader that takes a culture reads the conventions; the shared Format Code and CSV cases hold the rest
    public void The_Format_Code_reads_the_conventions()
    {
        var culture = HeldCultures.With(CultureInfo.GetCultureInfo("de-CH"), new()
        {
            Number = new() { Group = "'", Decimal = "," },
            Date = new() { AbbreviatedMonths = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"] },
        });
        Assert.True(FormatCode.TryParse("#,##0.00", out var number, out _));
        Assert.Equal("1'234'567,50", number.Format(1234567.5m, culture));
        Assert.True(FormatCode.TryParse("mmm yyyy", out var month, out _));
        Assert.Equal("III 2026", month.Format(new DateTime(2026, 3, 5), culture));
        // de-CH has abbreviated names of its own beside a day, which change only by being given (ADR-0511 section 1).
        Assert.True(FormatCode.TryParse("d mmm yyyy", out var day, out _));
        Assert.Equal("5 März 2026", day.Format(new DateTime(2026, 3, 5), culture));
    }
}
