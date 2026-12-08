using System.Collections.Concurrent;
using System.Globalization;

namespace ExGrid.Cultures;

/// <summary>
/// Reads a culture as the family holds it (ADR-0510). A Held Culture's number and date conventions come from the
/// Culture Table, the same on every machine; .NET's own copy of them comes from the operating system's ICU or
/// from Windows, and changes when that does (de-CH's group separator and hu-HU's currency digits did, between
/// ICU 76 and ICU 78).
/// </summary>
internal static class HeldCulture
{
    private static readonly ConcurrentDictionary<string, CultureInfo> Read = new(StringComparer.OrdinalIgnoreCase);

    // A formatter is called once a cell with the same culture object: the last one asked about is answered
    // without a lookup. Only a read-only culture is remembered, since another could change after it was asked.
    [ThreadStatic] private static CultureInfo? _lastGiven;
    [ThreadStatic] private static CultureInfo? _lastRead;

    /// <summary>The names of the Held Cultures, as .NET spells them.</summary>
    internal static IReadOnlyList<string> Names { get; } = [.. HeldCultureTable.Cultures.Keys.Order(StringComparer.Ordinal)];

    /// <summary>What the Culture Table was written from: the .NET runtime and its ICU.</summary>
    internal static string Source => HeldCultureTable.Source;

    /// <summary>Whether the Culture Table holds a culture of this name, whatever its case.</summary>
    internal static bool Holds(string name)
    {
        ArgumentNullException.ThrowIfNull(name);
        return HeldCultureTable.Cultures.ContainsKey(name);
    }

    /// <summary>
    /// The culture the family reads where <paramref name="culture"/> is asked for. A Held Culture is read
    /// <b>by its name</b>: the answer is a read-only culture of that name whose number and date conventions are
    /// the Culture Table's, whatever the given object or the machine holds. Any other culture is answered as
    /// it was given: the invariant culture, a culture the table does not hold, and a culture given another
    /// calendar than the Gregorian, which the table does not describe. A culture that carries a Consumer's own
    /// conventions (ADR-0511) is answered with them, whatever was changed on the object since.
    /// </summary>
    internal static CultureInfo Of(CultureInfo culture)
    {
        ArgumentNullException.ThrowIfNull(culture);
        if (ReferenceEquals(culture, _lastGiven)) return _lastRead!;
        var read = Resolve(culture);
        if (culture.IsReadOnly)
        {
            _lastGiven = culture;
            _lastRead = read;
        }
        return read;
    }

    private static CultureInfo Resolve(CultureInfo culture)
    {
        // A culture that carries a Consumer's own conventions (ADR-0511) is read by the name it carries them in.
        if (ConventionsName.Of(culture) is { } carried) return CulturesWithConventions.Read(carried);
        var name = culture.Name;
        if (name.Length == 0 || !HeldCultureTable.Cultures.TryGetValue(name, out var held)) return culture;
        if (culture.DateTimeFormat.Calendar is not GregorianCalendar) return culture;
        return Read.GetOrAdd(name, static (key, conventions) => Held((CultureInfo)CultureInfo.GetCultureInfo(key).Clone(), conventions), held);
    }

    // The machine's culture of that name gives what the table does not hold (its comparison of text, its casing,
    // its era's name); every number convention, and every date convention .NET lets be set, is the table's.
    /// <summary><paramref name="culture"/>, which can still be written to, with <paramref name="held"/> as its conventions, read-only.</summary>
    internal static CultureInfo Held(CultureInfo culture, HeldCultureConventions held)
    {
        culture.NumberFormat = NumberOf(held.Number);
        Write(culture.DateTimeFormat, held.Date);
        return CultureInfo.ReadOnly(culture);
    }

    private static NumberFormatInfo NumberOf(HeldNumberConventions held) => new()
    {
        NumberDecimalSeparator = held.Decimal,
        NumberGroupSeparator = held.Group,
        NumberGroupSizes = held.GroupSizes,
        NumberDecimalDigits = held.Digits,
        NumberNegativePattern = held.NegativePattern,
        NegativeSign = held.NegativeSign,
        PositiveSign = held.PositiveSign,
        CurrencyDecimalSeparator = held.CurrencyDecimal,
        CurrencyGroupSeparator = held.CurrencyGroup,
        CurrencyGroupSizes = held.CurrencyGroupSizes,
        CurrencyDecimalDigits = held.CurrencyDigits,
        CurrencySymbol = held.CurrencySymbol,
        CurrencyPositivePattern = held.CurrencyPositivePattern,
        CurrencyNegativePattern = held.CurrencyNegativePattern,
        PercentDecimalSeparator = held.PercentDecimal,
        PercentGroupSeparator = held.PercentGroup,
        PercentGroupSizes = held.PercentGroupSizes,
        PercentDecimalDigits = held.PercentDigits,
        PercentSymbol = held.PercentSymbol,
        PerMilleSymbol = held.PerMilleSymbol,
        PercentPositivePattern = held.PercentPositivePattern,
        PercentNegativePattern = held.PercentNegativePattern,
        NaNSymbol = held.NaN,
        PositiveInfinitySymbol = held.PositiveInfinity,
        NegativeInfinitySymbol = held.NegativeInfinity,
    };

    private static void Write(DateTimeFormatInfo date, HeldDateConventions held)
    {
        date.DayNames = held.Days;
        date.AbbreviatedDayNames = held.AbbreviatedDays;
        date.ShortestDayNames = held.ShortestDays;
        date.MonthNames = Thirteen(held.Months);
        date.AbbreviatedMonthNames = Thirteen(held.AbbreviatedMonths);
        date.MonthGenitiveNames = Thirteen(held.GenitiveMonths);
        date.AbbreviatedMonthGenitiveNames = Thirteen(held.AbbreviatedGenitiveMonths);
        date.AMDesignator = held.Am;
        date.PMDesignator = held.Pm;
        date.DateSeparator = held.DateSeparator;
        date.TimeSeparator = held.TimeSeparator;
        date.FirstDayOfWeek = (DayOfWeek)held.FirstDayOfWeek;
        date.CalendarWeekRule = (CalendarWeekRule)held.CalendarWeekRule;
        // Each standard pattern becomes the only one of its kind, so the machine's alternatives go with its own.
        date.SetAllDateTimePatterns([held.ShortDate], 'd');
        date.SetAllDateTimePatterns([held.LongDate], 'D');
        date.SetAllDateTimePatterns([held.ShortTime], 't');
        date.SetAllDateTimePatterns([held.LongTime], 'T');
        date.SetAllDateTimePatterns([held.YearMonth], 'y');
        date.MonthDayPattern = held.MonthDay;
        // Last: .NET derives it again whenever the long date or the long time is set.
        date.FullDateTimePattern = held.FullDateTime;
    }

    // .NET's lists of month names have a thirteenth place, empty in the Gregorian calendar.
    private static string[] Thirteen(string[] twelve) => [.. twelve, ""];
}
