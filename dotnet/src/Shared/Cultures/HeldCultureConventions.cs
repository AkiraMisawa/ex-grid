namespace ExGrid.Cultures;

// The shape of the Culture Table's entries (ADR-0510). The generated HeldCultureTable.cs builds these by
// position, in the order dotnet/tools/culture-table writes them: a member added here is added there.

/// <summary>A Held Culture's number, currency and percent conventions, as .NET's NumberFormatInfo names them.</summary>
internal sealed record HeldNumberConventions(
    string Decimal,
    string Group,
    int[] GroupSizes,
    int Digits,
    int NegativePattern,
    string NegativeSign,
    string PositiveSign,
    string CurrencyDecimal,
    string CurrencyGroup,
    int[] CurrencyGroupSizes,
    int CurrencyDigits,
    string CurrencySymbol,
    int CurrencyPositivePattern,
    int CurrencyNegativePattern,
    string PercentDecimal,
    string PercentGroup,
    int[] PercentGroupSizes,
    int PercentDigits,
    string PercentSymbol,
    string PerMilleSymbol,
    int PercentPositivePattern,
    int PercentNegativePattern,
    string NaN,
    string PositiveInfinity,
    string NegativeInfinity);

/// <summary>
/// A Held Culture's date and time conventions, as .NET's DateTimeFormatInfo names them. The four lists of month
/// names hold twelve; the lists of day names start on Sunday.
/// </summary>
internal sealed record HeldDateConventions(
    string ShortDate,
    string LongDate,
    string ShortTime,
    string LongTime,
    string FullDateTime,
    string MonthDay,
    string YearMonth,
    string Am,
    string Pm,
    string DateSeparator,
    string TimeSeparator,
    int FirstDayOfWeek,
    int CalendarWeekRule,
    string[] Days,
    string[] AbbreviatedDays,
    string[] ShortestDays,
    string[] Months,
    string[] AbbreviatedMonths,
    string[] GenitiveMonths,
    string[] AbbreviatedGenitiveMonths);

/// <summary>One Held Culture's entry in the Culture Table.</summary>
internal sealed record HeldCultureConventions(HeldNumberConventions Number, HeldDateConventions Date);
