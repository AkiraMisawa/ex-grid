using System.Globalization;

namespace ExGrid.Data;

/// <summary>
/// A Consumer's own conventions for a Held Culture (ADR-0511): the Culture Table's two parts, holding only the
/// members to change. <see cref="HeldCultures.With"/> answers the culture that has them, and every part of the
/// family that takes a culture then reads them, a Blazor component's Script Core included. It is the same data
/// <c>@ex-grid/data</c>'s <c>localeWith</c> takes, under the same member names.
/// </summary>
/// <remarks>
/// A member left <see langword="null"/> stays the Culture Table's. What is refused is refused by
/// <see cref="HeldCultures.With"/>, naming the member.
/// </remarks>
public sealed class CultureConventions
{
    /// <summary>How the culture writes a number, a currency amount and a percentage, where that differs from the Culture Table.</summary>
    public NumberConventions? Number { get; init; }

    /// <summary>How the culture writes a date and a time, where that differs from the Culture Table.</summary>
    public DateConventions? Date { get; init; }
}

/// <summary>
/// The members of a Held Culture's number conventions a Consumer changes (ADR-0511), each named as the Culture
/// Table names it and standing for the member of <see cref="NumberFormatInfo"/> its summary names. A member left
/// <see langword="null"/> stays the table's.
/// </summary>
public sealed class NumberConventions
{
    /// <summary>The decimal separator. Not empty, and without a digit. <see cref="NumberFormatInfo.NumberDecimalSeparator"/>.</summary>
    public string? Decimal { get; init; }

    /// <summary>The group separator. It may be empty, and holds no digit. <see cref="NumberFormatInfo.NumberGroupSeparator"/>.</summary>
    public string? Group { get; init; }

    /// <summary>The sizes of the groups, the rightmost first, the last repeating: each from 1 to 9, where only the last may be 0, for no group past it. <see cref="NumberFormatInfo.NumberGroupSizes"/>.</summary>
    public IReadOnlyList<int>? GroupSizes { get; init; }

    /// <summary>The decimal places <c>N</c> writes, 0 to 99. <see cref="NumberFormatInfo.NumberDecimalDigits"/>.</summary>
    public int? Digits { get; init; }

    /// <summary>How a negative number is laid out, 0 to 4. <see cref="NumberFormatInfo.NumberNegativePattern"/>.</summary>
    public int? NegativePattern { get; init; }

    /// <summary>The negative sign. Not empty, and without a digit. <see cref="NumberFormatInfo.NegativeSign"/>.</summary>
    public string? NegativeSign { get; init; }

    /// <summary>The positive sign. Not empty, and without a digit. <see cref="NumberFormatInfo.PositiveSign"/>.</summary>
    public string? PositiveSign { get; init; }

    /// <summary>A currency amount's decimal separator. Not empty, and without a digit. <see cref="NumberFormatInfo.CurrencyDecimalSeparator"/>.</summary>
    public string? CurrencyDecimal { get; init; }

    /// <summary>A currency amount's group separator. It may be empty, and holds no digit. <see cref="NumberFormatInfo.CurrencyGroupSeparator"/>.</summary>
    public string? CurrencyGroup { get; init; }

    /// <summary>The sizes of a currency amount's groups, as <see cref="GroupSizes"/>. <see cref="NumberFormatInfo.CurrencyGroupSizes"/>.</summary>
    public IReadOnlyList<int>? CurrencyGroupSizes { get; init; }

    /// <summary>The decimal places <c>C</c> writes, 0 to 99. <see cref="NumberFormatInfo.CurrencyDecimalDigits"/>.</summary>
    public int? CurrencyDigits { get; init; }

    /// <summary>The currency's symbol. It may be empty. <see cref="NumberFormatInfo.CurrencySymbol"/>.</summary>
    public string? CurrencySymbol { get; init; }

    /// <summary>How a positive currency amount is laid out, 0 to 3. <see cref="NumberFormatInfo.CurrencyPositivePattern"/>.</summary>
    public int? CurrencyPositivePattern { get; init; }

    /// <summary>How a negative currency amount is laid out, 0 to 16. <see cref="NumberFormatInfo.CurrencyNegativePattern"/>.</summary>
    public int? CurrencyNegativePattern { get; init; }

    /// <summary>A percentage's decimal separator. Not empty, and without a digit. <see cref="NumberFormatInfo.PercentDecimalSeparator"/>.</summary>
    public string? PercentDecimal { get; init; }

    /// <summary>A percentage's group separator. It may be empty, and holds no digit. <see cref="NumberFormatInfo.PercentGroupSeparator"/>.</summary>
    public string? PercentGroup { get; init; }

    /// <summary>The sizes of a percentage's groups, as <see cref="GroupSizes"/>. <see cref="NumberFormatInfo.PercentGroupSizes"/>.</summary>
    public IReadOnlyList<int>? PercentGroupSizes { get; init; }

    /// <summary>The decimal places <c>P</c> writes, 0 to 99. <see cref="NumberFormatInfo.PercentDecimalDigits"/>.</summary>
    public int? PercentDigits { get; init; }

    /// <summary>The percent sign. Not empty. <see cref="NumberFormatInfo.PercentSymbol"/>.</summary>
    public string? PercentSymbol { get; init; }

    /// <summary>The per mille sign. Not empty. <see cref="NumberFormatInfo.PerMilleSymbol"/>.</summary>
    public string? PerMilleSymbol { get; init; }

    /// <summary>How a positive percentage is laid out, 0 to 3. <see cref="NumberFormatInfo.PercentPositivePattern"/>.</summary>
    public int? PercentPositivePattern { get; init; }

    /// <summary>How a negative percentage is laid out, 0 to 11. <see cref="NumberFormatInfo.PercentNegativePattern"/>.</summary>
    public int? PercentNegativePattern { get; init; }

    /// <summary>The text of a number that is not one. Not empty. <see cref="NumberFormatInfo.NaNSymbol"/>.</summary>
    public string? NaN { get; init; }

    /// <summary>The text of positive infinity. Not empty. <see cref="NumberFormatInfo.PositiveInfinitySymbol"/>.</summary>
    public string? PositiveInfinity { get; init; }

    /// <summary>The text of negative infinity. Not empty. <see cref="NumberFormatInfo.NegativeInfinitySymbol"/>.</summary>
    public string? NegativeInfinity { get; init; }
}

/// <summary>
/// The members of a Held Culture's date conventions a Consumer changes (ADR-0511), each named as the Culture
/// Table names it and standing for the member of <see cref="DateTimeFormatInfo"/> its summary names, in the
/// Gregorian calendar. A member left <see langword="null"/> stays the table's. A pattern is a .NET custom date
/// and time format. An era's name cannot be given: .NET lets no one set it.
/// </summary>
public sealed class DateConventions
{
    /// <summary>The short date pattern, <c>d</c>. It names a year, a month and a day, since a typed date is read in its order. <see cref="DateTimeFormatInfo.ShortDatePattern"/>.</summary>
    public string? ShortDate { get; init; }

    /// <summary>The long date pattern, <c>D</c>. <see cref="DateTimeFormatInfo.LongDatePattern"/>.</summary>
    public string? LongDate { get; init; }

    /// <summary>The short time pattern, <c>t</c>. <see cref="DateTimeFormatInfo.ShortTimePattern"/>.</summary>
    public string? ShortTime { get; init; }

    /// <summary>The long time pattern, <c>T</c>. <see cref="DateTimeFormatInfo.LongTimePattern"/>.</summary>
    public string? LongTime { get; init; }

    /// <summary>The full date and time pattern, <c>F</c>. <see cref="DateTimeFormatInfo.FullDateTimePattern"/>.</summary>
    public string? FullDateTime { get; init; }

    /// <summary>The month and day pattern, <c>M</c>. <see cref="DateTimeFormatInfo.MonthDayPattern"/>.</summary>
    public string? MonthDay { get; init; }

    /// <summary>The year and month pattern, <c>Y</c>. <see cref="DateTimeFormatInfo.YearMonthPattern"/>.</summary>
    public string? YearMonth { get; init; }

    /// <summary>The designator of the hours before noon. Not empty. <see cref="DateTimeFormatInfo.AMDesignator"/>.</summary>
    public string? Am { get; init; }

    /// <summary>The designator of the hours after noon. Not empty. <see cref="DateTimeFormatInfo.PMDesignator"/>.</summary>
    public string? Pm { get; init; }

    /// <summary>What <c>/</c> stands for in a pattern. Not empty. <see cref="DateTimeFormatInfo.DateSeparator"/>.</summary>
    public string? DateSeparator { get; init; }

    /// <summary>What <c>:</c> stands for in a pattern. Not empty. <see cref="DateTimeFormatInfo.TimeSeparator"/>.</summary>
    public string? TimeSeparator { get; init; }

    /// <summary>The first day of the week. The C# engines read it; a Script Core carries it and does not. <see cref="DateTimeFormatInfo.FirstDayOfWeek"/>.</summary>
    public DayOfWeek? FirstDayOfWeek { get; init; }

    /// <summary>How the first week of a year is found. The C# engines read it; a Script Core carries it and does not. <see cref="DateTimeFormatInfo.CalendarWeekRule"/>.</summary>
    public CalendarWeekRule? CalendarWeekRule { get; init; }

    /// <summary>Each day's name, Sunday first: seven, none empty. <see cref="DateTimeFormatInfo.DayNames"/>.</summary>
    public IReadOnlyList<string>? Days { get; init; }

    /// <summary>Each day's abbreviated name, Sunday first: seven, none empty. <see cref="DateTimeFormatInfo.AbbreviatedDayNames"/>.</summary>
    public IReadOnlyList<string>? AbbreviatedDays { get; init; }

    /// <summary>Each day's shortest name, Sunday first: seven, none empty. The C# engines read it; a Script Core carries it and does not. <see cref="DateTimeFormatInfo.ShortestDayNames"/>.</summary>
    public IReadOnlyList<string>? ShortestDays { get; init; }

    /// <summary>Each month's name, January first: twelve, none empty. Where the Held Culture's names beside a day are its month names, giving these alone changes both; where it has genitive names of its own, <see cref="GenitiveMonths"/> changes only by being given. <see cref="DateTimeFormatInfo.MonthNames"/>.</summary>
    public IReadOnlyList<string>? Months { get; init; }

    /// <summary>Each month's abbreviated name: twelve, none empty. It stands to <see cref="AbbreviatedGenitiveMonths"/> as <see cref="Months"/> to <see cref="GenitiveMonths"/>. <see cref="DateTimeFormatInfo.AbbreviatedMonthNames"/>.</summary>
    public IReadOnlyList<string>? AbbreviatedMonths { get; init; }

    /// <summary>Each month's name beside a day: twelve, none empty. <see cref="DateTimeFormatInfo.MonthGenitiveNames"/>.</summary>
    public IReadOnlyList<string>? GenitiveMonths { get; init; }

    /// <summary>Each month's abbreviated name beside a day: twelve, none empty. <see cref="DateTimeFormatInfo.AbbreviatedMonthGenitiveNames"/>.</summary>
    public IReadOnlyList<string>? AbbreviatedGenitiveMonths { get; init; }
}
