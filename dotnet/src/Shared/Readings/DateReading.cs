using System.Globalization;

namespace ExGrid.Readings;

/// <summary>
/// A date read under an exact format as .NET reads it, with an hour written 24 refused (ADR-0560). Up to .NET 10
/// an hour runs from 0 to 23 and <c>24:00</c> is no time. .NET 11 reads <c>24:00:00</c> as the midnight that ends
/// the day, so <c>2026-01-05T24:00:00</c> is 6 January there, and a text refused on one runtime would be a date on
/// the next. The Script Core refuses it too, so the family reads one text one way wherever it runs.
/// </summary>
/// <remarks>
/// Every caller reads the clock a text writes: no style here moves a value to another zone's clock. That is what
/// lets an hour written 24 be told from the result, which is then a midnight.
/// </remarks>
// The one place that asks .NET to read a date text (RS0030, BannedSymbols.txt): what it answers is checked below.
#pragma warning disable RS0030
internal static class DateReading
{
    /// <summary>What .NET's <c>DateTime.TryParseExact</c> reads, where the text does not write its hour as 24.</summary>
    internal static bool TryExact(ReadOnlySpan<char> text, string format, IFormatProvider? provider, DateTimeStyles styles, out DateTime date)
    {
        if (!DateTime.TryParseExact(text, format, provider, styles, out date))
            return false;
        if (!MayHaveWritten24(text, format, date.TimeOfDay))
            return true;
        var read = date;
        for (var at = text.IndexOf("24"); at >= 0; at = Next(text, at))
        {
            if (DateTime.TryParseExact(AnHourEarlier(text, at), format, provider, styles, out var earlier) && read - earlier == TimeSpan.FromHours(1))
            {
                date = default;
                return false;
            }
        }
        return true;
    }

    /// <summary>The same, under the first of <paramref name="formats"/> that reads the text.</summary>
    internal static bool TryExact(ReadOnlySpan<char> text, string[] formats, IFormatProvider? provider, DateTimeStyles styles, out DateTime date)
    {
        foreach (var format in formats)
        {
            if (TryExact(text, format, provider, styles, out date))
                return true;
        }
        date = default;
        return false;
    }

    /// <summary>What .NET's <c>DateTimeOffset.TryParseExact</c> reads, where the text does not write its hour as 24.</summary>
    internal static bool TryExact(ReadOnlySpan<char> text, string format, IFormatProvider? provider, DateTimeStyles styles, out DateTimeOffset date)
    {
        if (!DateTimeOffset.TryParseExact(text, format, provider, styles, out date))
            return false;
        if (!MayHaveWritten24(text, format, date.TimeOfDay))
            return true;
        var read = date;
        for (var at = text.IndexOf("24"); at >= 0; at = Next(text, at))
        {
            // By the clock each shows, which a change to the offset's own digits leaves where it was.
            if (DateTimeOffset.TryParseExact(AnHourEarlier(text, at), format, provider, styles, out var earlier)
                && read.DateTime - earlier.DateTime == TimeSpan.FromHours(1))
            {
                date = default;
                return false;
            }
        }
        return true;
    }

    /// <summary>What .NET's <c>DateTime.ParseExact</c> reads, where the text does not write its hour as 24.</summary>
    /// <exception cref="FormatException">The text is not a date under the format.</exception>
    internal static DateTime Exact(string text, string format, IFormatProvider? provider)
        => TryExact(text, format, provider, DateTimeStyles.None, out DateTime date)
            ? date
            : throw new FormatException($"'{text}' is not a date written as {format}.");

    // .NET 11 reads an hour of 24 only with no minute, second or fraction after it, as the next midnight. So a
    // result that is no midnight, a text without the digits, and a format with no hour of the 24-hour clock in it
    // (one letter is a standard format, which may hold one) have nothing to ask.
    private static bool MayHaveWritten24(ReadOnlySpan<char> text, string format, TimeSpan timeOfDay)
        => timeOfDay == TimeSpan.Zero && (format.Length == 1 || format.Contains('H')) && text.Contains("24", StringComparison.Ordinal);

    // The text with the 24 at this place written 23. Where that 24 is the hour, and only there, it reads as the
    // clock one hour before the midnight: a year, a day, a minute or an offset moved by one of its own moves the
    // clock by a year, a day or a minute, or not at all.
    private static string AnHourEarlier(ReadOnlySpan<char> text, int at)
        => string.Concat(text[..at], "23", text[(at + 2)..]);

    private static int Next(ReadOnlySpan<char> text, int at)
    {
        var next = text[(at + 1)..].IndexOf("24");
        return next < 0 ? -1 : at + 1 + next;
    }
}
