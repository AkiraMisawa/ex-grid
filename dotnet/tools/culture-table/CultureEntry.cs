using System.Globalization;
using System.Text.Json.Nodes;

namespace ExGrid.CultureTable;

/// <summary>
/// One culture's entry in the Culture Table (ADR-0510): the members of .NET's NumberFormatInfo and
/// DateTimeFormatInfo the table holds, under the names tests/cases/data/held-cultures.json gives them. The
/// table's writer reads a machine's culture with it, and the tests read with it what the family answers for a
/// Held Culture, so the two cannot name a member differently.
/// </summary>
internal static class CultureEntry
{
    public static JsonObject Of(CultureInfo culture)
    {
        var n = culture.NumberFormat;
        var d = culture.DateTimeFormat;
        var genitive = !d.MonthNames.SequenceEqual(d.MonthGenitiveNames)
            || !d.AbbreviatedMonthNames.SequenceEqual(d.AbbreviatedMonthGenitiveNames);
        return new JsonObject
        {
            ["number"] = new JsonObject
            {
                ["decimal"] = n.NumberDecimalSeparator,
                ["group"] = n.NumberGroupSeparator,
                ["groupSizes"] = Ints(n.NumberGroupSizes),
                ["digits"] = n.NumberDecimalDigits,
                ["negativePattern"] = n.NumberNegativePattern,
                ["negativeSign"] = n.NegativeSign,
                ["positiveSign"] = n.PositiveSign,
                ["currencyDecimal"] = n.CurrencyDecimalSeparator,
                ["currencyGroup"] = n.CurrencyGroupSeparator,
                ["currencyGroupSizes"] = Ints(n.CurrencyGroupSizes),
                ["currencyDigits"] = n.CurrencyDecimalDigits,
                ["currencySymbol"] = n.CurrencySymbol,
                ["currencyPositivePattern"] = n.CurrencyPositivePattern,
                ["currencyNegativePattern"] = n.CurrencyNegativePattern,
                ["percentDecimal"] = n.PercentDecimalSeparator,
                ["percentGroup"] = n.PercentGroupSeparator,
                ["percentGroupSizes"] = Ints(n.PercentGroupSizes),
                ["percentDigits"] = n.PercentDecimalDigits,
                ["percentSymbol"] = n.PercentSymbol,
                ["perMilleSymbol"] = n.PerMilleSymbol,
                ["percentPositivePattern"] = n.PercentPositivePattern,
                ["percentNegativePattern"] = n.PercentNegativePattern,
                ["nan"] = n.NaNSymbol,
                ["positiveInfinity"] = n.PositiveInfinitySymbol,
                ["negativeInfinity"] = n.NegativeInfinitySymbol,
            },
            ["date"] = new JsonObject
            {
                ["shortDate"] = d.ShortDatePattern,
                ["longDate"] = d.LongDatePattern,
                ["shortTime"] = d.ShortTimePattern,
                ["longTime"] = d.LongTimePattern,
                ["fullDateTime"] = d.FullDateTimePattern,
                ["monthDay"] = d.MonthDayPattern,
                ["yearMonth"] = d.YearMonthPattern,
                ["am"] = d.AMDesignator,
                ["pm"] = d.PMDesignator,
                ["dateSeparator"] = d.DateSeparator,
                ["timeSeparator"] = d.TimeSeparator,
                ["era"] = d.GetEraName(1),
                ["useGenitive"] = genitive,
                ["firstDayOfWeek"] = (int)d.FirstDayOfWeek,
                ["calendarWeekRule"] = (int)d.CalendarWeekRule,
                ["days"] = Strings(d.DayNames),
                ["abbreviatedDays"] = Strings(d.AbbreviatedDayNames),
                ["shortestDays"] = Strings(d.ShortestDayNames),
                ["months"] = Strings(d.MonthNames[..12]),
                ["abbreviatedMonths"] = Strings(d.AbbreviatedMonthNames[..12]),
                ["genitiveMonths"] = Strings(d.MonthGenitiveNames[..12]),
                ["abbreviatedGenitiveMonths"] = Strings(d.AbbreviatedMonthGenitiveNames[..12]),
            },
        };
    }

    private static JsonArray Ints(int[] values) => new(values.Select(v => (JsonNode)v).ToArray());

    private static JsonArray Strings(string[] values) => new(values.Select(v => (JsonNode)v).ToArray());
}
