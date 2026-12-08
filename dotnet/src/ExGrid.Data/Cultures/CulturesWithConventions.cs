using System.Collections.Concurrent;
using System.Globalization;
using System.Text;
using System.Text.Json;
using ExGrid.Data;

namespace ExGrid.Cultures;

/// <summary>
/// Held Cultures that carry a Consumer's own conventions (ADR-0511): the culture <c>HeldCultures.With</c> answers,
/// the name it carries its conventions in, and the reading of such a name. <c>@ex-grid/data</c>'s
/// <c>culture-conventions.ts</c> writes and reads the same name, and <c>tests/cases/data/culture-conventions.json</c>
/// holds the two to each other. <c>ExSheet.Engine</c>, which compiles the shared reader in, has a class of this
/// name that refuses such a culture (ADR-0511 section 4).
/// </summary>
internal static class CulturesWithConventions
{
    /// <summary>What a member holds, and so what is refused in it (ADR-0511 section 3).</summary>
    private enum Kind
    {
        /// <summary>A text that is not empty.</summary>
        Text,
        /// <summary>A text that may be empty.</summary>
        Open,
        /// <summary>A decimal separator or a sign: not empty, and no digit.</summary>
        Mark,
        /// <summary>A group separator: no digit, and it may be empty.</summary>
        Group,
        /// <summary>A whole number from 0 to the member's limit.</summary>
        Whole,
        /// <summary>The sizes of a number's groups.</summary>
        Sizes,
        /// <summary>A list of as many names as the member's limit, none empty.</summary>
        Names,
        /// <summary>The short date pattern, which names a year, a month and a day.</summary>
        ShortDate,
    }

    private readonly record struct Member(string Name, Kind Kind, int Limit = 0);

    private const string Number = "number";
    private const string Date = "date";

    /// <summary>A culture's conventions as the name carries them: each part's members in this order, which is the
    /// Culture Table's. <c>culture-conventions.ts</c> holds the same list.</summary>
    private static readonly (string Part, Member[] Members)[] Parts =
    [
        (Number,
        [
            new("decimal", Kind.Mark), new("group", Kind.Group), new("groupSizes", Kind.Sizes), new("digits", Kind.Whole, 99),
            new("negativePattern", Kind.Whole, 4), new("negativeSign", Kind.Mark), new("positiveSign", Kind.Mark),
            new("currencyDecimal", Kind.Mark), new("currencyGroup", Kind.Group), new("currencyGroupSizes", Kind.Sizes),
            new("currencyDigits", Kind.Whole, 99), new("currencySymbol", Kind.Open), new("currencyPositivePattern", Kind.Whole, 3),
            new("currencyNegativePattern", Kind.Whole, 16),
            new("percentDecimal", Kind.Mark), new("percentGroup", Kind.Group), new("percentGroupSizes", Kind.Sizes),
            new("percentDigits", Kind.Whole, 99), new("percentSymbol", Kind.Text), new("perMilleSymbol", Kind.Text),
            new("percentPositivePattern", Kind.Whole, 3), new("percentNegativePattern", Kind.Whole, 11),
            new("nan", Kind.Text), new("positiveInfinity", Kind.Text), new("negativeInfinity", Kind.Text),
        ]),
        (Date,
        [
            new("shortDate", Kind.ShortDate), new("longDate", Kind.Text), new("shortTime", Kind.Text), new("longTime", Kind.Text),
            new("fullDateTime", Kind.Text), new("monthDay", Kind.Text), new("yearMonth", Kind.Text), new("am", Kind.Text), new("pm", Kind.Text),
            new("dateSeparator", Kind.Text), new("timeSeparator", Kind.Text),
            new("firstDayOfWeek", Kind.Whole, 6), new("calendarWeekRule", Kind.Whole, 2),
            new("days", Kind.Names, 7), new("abbreviatedDays", Kind.Names, 7), new("shortestDays", Kind.Names, 7),
            new("months", Kind.Names, 12), new("abbreviatedMonths", Kind.Names, 12), new("genitiveMonths", Kind.Names, 12),
            new("abbreviatedGenitiveMonths", Kind.Names, 12),
        ]),
    ];

    /// <summary>A culture that carries conventions, as it was read or made once: the culture every reader is
    /// answered with, the Held Culture it is of, and its given members by <c>part.member</c>, each a
    /// <see cref="string"/>, an <see cref="int"/>, an <c>int[]</c> or a <c>string[]</c>.</summary>
    private sealed record Carried(CultureInfo Culture, string Base, IReadOnlyDictionary<string, object> Members);

    private static readonly ConcurrentDictionary<string, Carried> Known = new(StringComparer.OrdinalIgnoreCase);

    // The Held Cultures' names as the table spells them, by the name in any case.
    private static readonly Dictionary<string, string> TableNames =
        HeldCultureTable.Cultures.Keys.ToDictionary(name => name, name => name, StringComparer.OrdinalIgnoreCase);

    private static ArgumentException Refused(string what) => new($"A culture's conventions are refused: {what} (ADR-0511).");

    private static ArgumentException Malformed(string name) => Refused($"'{name}' is not a culture's name as localeWith writes it");

    // ── What is given, checked ─────────────────────────────────────────────────────────────────────────────

    /// <summary>The members <paramref name="conventions"/> gives, each checked on its own.</summary>
    private static Dictionary<string, object> Checked(CultureConventions conventions)
    {
        var given = new Dictionary<string, object?>(StringComparer.Ordinal);
        if (conventions.Number is { } n)
        {
            given["number.decimal"] = n.Decimal;
            given["number.group"] = n.Group;
            given["number.groupSizes"] = n.GroupSizes;
            given["number.digits"] = n.Digits;
            given["number.negativePattern"] = n.NegativePattern;
            given["number.negativeSign"] = n.NegativeSign;
            given["number.positiveSign"] = n.PositiveSign;
            given["number.currencyDecimal"] = n.CurrencyDecimal;
            given["number.currencyGroup"] = n.CurrencyGroup;
            given["number.currencyGroupSizes"] = n.CurrencyGroupSizes;
            given["number.currencyDigits"] = n.CurrencyDigits;
            given["number.currencySymbol"] = n.CurrencySymbol;
            given["number.currencyPositivePattern"] = n.CurrencyPositivePattern;
            given["number.currencyNegativePattern"] = n.CurrencyNegativePattern;
            given["number.percentDecimal"] = n.PercentDecimal;
            given["number.percentGroup"] = n.PercentGroup;
            given["number.percentGroupSizes"] = n.PercentGroupSizes;
            given["number.percentDigits"] = n.PercentDigits;
            given["number.percentSymbol"] = n.PercentSymbol;
            given["number.perMilleSymbol"] = n.PerMilleSymbol;
            given["number.percentPositivePattern"] = n.PercentPositivePattern;
            given["number.percentNegativePattern"] = n.PercentNegativePattern;
            given["number.nan"] = n.NaN;
            given["number.positiveInfinity"] = n.PositiveInfinity;
            given["number.negativeInfinity"] = n.NegativeInfinity;
        }
        if (conventions.Date is { } d)
        {
            given["date.shortDate"] = d.ShortDate;
            given["date.longDate"] = d.LongDate;
            given["date.shortTime"] = d.ShortTime;
            given["date.longTime"] = d.LongTime;
            given["date.fullDateTime"] = d.FullDateTime;
            given["date.monthDay"] = d.MonthDay;
            given["date.yearMonth"] = d.YearMonth;
            given["date.am"] = d.Am;
            given["date.pm"] = d.Pm;
            given["date.dateSeparator"] = d.DateSeparator;
            given["date.timeSeparator"] = d.TimeSeparator;
            given["date.firstDayOfWeek"] = d.FirstDayOfWeek is { } first ? (int)first : null;
            given["date.calendarWeekRule"] = d.CalendarWeekRule is { } rule ? (int)rule : null;
            given["date.days"] = d.Days;
            given["date.abbreviatedDays"] = d.AbbreviatedDays;
            given["date.shortestDays"] = d.ShortestDays;
            given["date.months"] = d.Months;
            given["date.abbreviatedMonths"] = d.AbbreviatedMonths;
            given["date.genitiveMonths"] = d.GenitiveMonths;
            given["date.abbreviatedGenitiveMonths"] = d.AbbreviatedGenitiveMonths;
        }

        var members = new Dictionary<string, object>(StringComparer.Ordinal);
        foreach (var (part, all) in Parts)
        {
            foreach (var member in all)
            {
                var path = $"{part}.{member.Name}";
                if (!given.TryGetValue(path, out var value) || value is null) continue;
                object raw = value switch
                {
                    IReadOnlyList<int> sizes => sizes.Select(size => (object?)size).ToArray(),
                    IReadOnlyList<string> names => names.Select(name => (object?)name).ToArray(),
                    _ => value,
                };
                members[path] = CheckedValue(path, raw, member);
            }
        }
        return members;
    }

    /// <summary>The members a name's JSON gives, each checked on its own; a part or a member the table does not have is refused.</summary>
    private static Dictionary<string, object> Checked(JsonElement conventions)
    {
        if (conventions.ValueKind != JsonValueKind.Object) throw Refused("they must be an object with a number part, a date part or both");
        foreach (var part in conventions.EnumerateObject())
            if (!Parts.Any(known => known.Part == part.Name)) throw Refused($"{part.Name} is not a part of a culture's conventions");

        var members = new Dictionary<string, object>(StringComparer.Ordinal);
        foreach (var (part, all) in Parts)
        {
            // A member written twice is read as JavaScript reads it, the last; the name is then not the one written for it.
            JsonElement? last = null;
            foreach (var each in conventions.EnumerateObject())
                if (each.Name == part) last = each.Value;
            if (last is not { } given) continue;
            if (given.ValueKind != JsonValueKind.Object) throw Refused($"{part} must be an object of the members to change");
            foreach (var each in given.EnumerateObject())
                if (!all.Any(known => known.Name == each.Name)) throw Refused($"{part}.{each.Name} is not a member of a culture's conventions");
            foreach (var member in all)
            {
                object? raw = null;
                var found = false;
                foreach (var each in given.EnumerateObject())
                {
                    if (each.Name != member.Name) continue;
                    raw = Raw(each.Value);
                    found = true;
                }
                if (found) members[$"{part}.{member.Name}"] = CheckedValue($"{part}.{member.Name}", raw, member);
            }
        }
        return members;
    }

    /// <summary>A JSON value as the checks read it: a text, a number, a list of those, or nothing they take.</summary>
    private static object? Raw(JsonElement value) => value.ValueKind switch
    {
        JsonValueKind.String => value.GetString(),
        JsonValueKind.Number => value.TryGetDouble(out var number) ? number : null,
        JsonValueKind.Array => value.EnumerateArray().Select(Raw).ToArray(),
        _ => null,
    };

    private static object CheckedValue(string path, object? raw, Member member)
    {
        switch (member.Kind)
        {
            case Kind.Whole:
                return Whole(raw, member.Limit) ?? throw Refused($"{path} must be a whole number from 0 to {member.Limit}");
            case Kind.Sizes:
            {
                var sizes = raw is object?[] { Length: > 0 } list ? list.Select(size => Whole(size, 9)).ToArray() : null;
                if (sizes is null || sizes.Where((size, index) => size is null || (size == 0 && index < sizes.Length - 1)).Any())
                    throw Refused($"{path} must be a list of group sizes, each from 1 to 9, where only the last may be 0");
                return sizes.Select(size => size!.Value).ToArray();
            }
            case Kind.Names:
            {
                if (raw is not object?[] list || list.Length != member.Limit) throw Refused($"{path} must be a list of {member.Limit} names");
                return list.Select((name, index) => CheckedText($"{path}[{index}]", name, Kind.Text)).ToArray();
            }
            default:
                return CheckedText(path, raw, member.Kind);
        }
    }

    private static int? Whole(object? raw, int limit) => raw switch
    {
        int whole when whole >= 0 && whole <= limit => whole,
        double number when number >= 0 && number <= limit && number == Math.Floor(number) => (int)number,
        _ => null,
    };

    private static string CheckedText(string path, object? raw, Kind kind)
    {
        if (raw is not string text) throw Refused($"{path} must be text");
        if (text.Length == 0 && kind is not (Kind.Open or Kind.Group)) throw Refused($"{path} must not be empty");
        for (var at = 0; at < text.Length; at++)
        {
            var paired = char.IsHighSurrogate(text[at]) && at + 1 < text.Length && char.IsLowSurrogate(text[at + 1]);
            if (text[at] < ' ' || (char.IsSurrogate(text[at]) && !paired))
                throw Refused($"{path} must not hold a control character or an unpaired surrogate");
            if (paired) at++;
        }
        if (kind is Kind.Mark or Kind.Group && text.Any(char.IsAsciiDigit)) throw Refused($"{path} must not hold a digit");
        if (kind is Kind.ShortDate)
        {
            var named = Unquoted(text);
            if (!named.Contains('y') || !named.Contains('M') || !named.Contains('d'))
                throw Refused($"{path} must name a year (y), a month (M) and a day (d)");
        }
        return text;
    }

    /// <summary>A pattern without its quoted runs, which are written as they stand and name nothing. A quote
    /// that is never closed quotes nothing.</summary>
    private static string Unquoted(string pattern)
    {
        var kept = new StringBuilder();
        var at = 0;
        while (at < pattern.Length)
        {
            var close = pattern[at] == '\'' ? pattern.IndexOf('\'', at + 1) : -1;
            if (close < 0) kept.Append(pattern[at++]);
            else at = close + 1;
        }
        return kept.ToString();
    }

    // ── The name ───────────────────────────────────────────────────────────────────────────────────────────

    /// <summary>The members as the name carries them: JSON with the parts and members in the table's order and no
    /// space. A text holds no control character, so only <c>"</c> and <c>\</c> are escaped in it.</summary>
    private static string Json(IReadOnlyDictionary<string, object> members)
    {
        static string Quoted(string text) => "\"" + text.Replace("\\", "\\\\", StringComparison.Ordinal).Replace("\"", "\\\"", StringComparison.Ordinal) + "\"";
        static string Written(object value) => value switch
        {
            string text => Quoted(text),
            int whole => whole.ToString(CultureInfo.InvariantCulture),
            int[] sizes => "[" + string.Join(",", sizes.Select(size => size.ToString(CultureInfo.InvariantCulture))) + "]",
            string[] names => "[" + string.Join(",", names.Select(Quoted)) + "]",
            _ => throw new InvalidOperationException($"Internal: a member holds a {value.GetType().Name}."),
        };

        var parts = new List<string>();
        foreach (var (part, all) in Parts)
        {
            var pairs = all.Where(member => members.ContainsKey($"{part}.{member.Name}"))
                .Select(member => $"{Quoted(member.Name)}:{Written(members[$"{part}.{member.Name}"])}").ToList();
            if (pairs.Count > 0) parts.Add($"{Quoted(part)}:{{{string.Join(",", pairs)}}}");
        }
        return "{" + string.Join(",", parts) + "}";
    }

    private const string Alphabet = "abcdefghijklmnopqrstuvwxyz234567";

    /// <summary>RFC 4648's base 32 of <paramref name="bytes"/>, in lower case and without padding.</summary>
    private static string Base32(ReadOnlySpan<byte> bytes)
    {
        var text = new StringBuilder();
        var (bits, held) = (0, 0);
        foreach (var each in bytes)
        {
            held = (held << 8) | each;
            bits += 8;
            while (bits >= 5)
            {
                bits -= 5;
                text.Append(Alphabet[(held >> bits) & 31]);
            }
            held &= (1 << bits) - 1;
        }
        if (bits > 0) text.Append(Alphabet[(held << (5 - bits)) & 31]);
        return text.ToString();
    }

    /// <summary>The bytes a base 32 text stands for, or <see langword="null"/> where it is not one <see cref="Base32"/> writes.</summary>
    private static byte[]? BytesOf(string text)
    {
        var bytes = new List<byte>();
        var (bits, held) = (0, 0);
        foreach (var character in text)
        {
            var digit = Alphabet.IndexOf(character, StringComparison.Ordinal);
            if (digit < 0) return null;
            held = (held << 5) | digit;
            bits += 5;
            if (bits < 8) continue;
            bits -= 8;
            bytes.Add((byte)((held >> bits) & 255));
            held &= (1 << bits) - 1;
        }
        // What is left is the padding of the last digit: under a digit's worth of bits, all zero.
        return bits >= 5 || held != 0 ? null : [.. bytes];
    }

    /// <summary>The name of the Held Culture <paramref name="held"/> with <paramref name="members"/>: its own name,
    /// the marker, and the members in subtags of eight characters, as BCP 47 allows a private-use subtag.</summary>
    private static string NameOf(string held, IReadOnlyDictionary<string, object> members)
    {
        // Conventions that change nothing are the culture's own name.
        if (members.Count == 0) return held;
        var digits = Base32(Encoding.UTF8.GetBytes(Json(members)));
        var name = new StringBuilder(held).Append(ConventionsName.Marker);
        for (var at = 0; at < digits.Length; at += 8)
        {
            if (at > 0) name.Append('-');
            name.Append(digits, at, Math.Min(8, digits.Length - at));
        }
        return name.ToString();
    }

    /// <summary>The Held Culture named <paramref name="name"/>, as the table spells it; any other culture, and the
    /// invariant one, is refused by name.</summary>
    private static string HeldName(string name) =>
        TableNames.TryGetValue(name, out var held) && held != "invariant"
            ? held
            : throw Refused($"'{(name.Length == 0 ? "invariant" : name)}' is not a Held Culture, and only a Held Culture takes conventions of its own");

    // ── What is read ───────────────────────────────────────────────────────────────────────────────────────

    /// <summary>The Held Culture's conventions with <paramref name="members"/> applied, checked as a whole (ADR-0511
    /// sections 1 and 3).</summary>
    private static HeldCultureConventions Applied(string held, IReadOnlyDictionary<string, object> members)
    {
        var table = HeldCultureTable.Cultures[held];
        T Of<T>(string path, T own) where T : notnull => members.TryGetValue(path, out var given) ? (T)given : own;

        var n = table.Number;
        var number = new HeldNumberConventions(
            Of("number.decimal", n.Decimal), Of("number.group", n.Group), Of("number.groupSizes", n.GroupSizes), Of("number.digits", n.Digits),
            Of("number.negativePattern", n.NegativePattern), Of("number.negativeSign", n.NegativeSign), Of("number.positiveSign", n.PositiveSign),
            Of("number.currencyDecimal", n.CurrencyDecimal), Of("number.currencyGroup", n.CurrencyGroup),
            Of("number.currencyGroupSizes", n.CurrencyGroupSizes), Of("number.currencyDigits", n.CurrencyDigits),
            Of("number.currencySymbol", n.CurrencySymbol), Of("number.currencyPositivePattern", n.CurrencyPositivePattern),
            Of("number.currencyNegativePattern", n.CurrencyNegativePattern),
            Of("number.percentDecimal", n.PercentDecimal), Of("number.percentGroup", n.PercentGroup),
            Of("number.percentGroupSizes", n.PercentGroupSizes), Of("number.percentDigits", n.PercentDigits),
            Of("number.percentSymbol", n.PercentSymbol), Of("number.perMilleSymbol", n.PerMilleSymbol),
            Of("number.percentPositivePattern", n.PercentPositivePattern), Of("number.percentNegativePattern", n.PercentNegativePattern),
            Of("number.nan", n.NaN), Of("number.positiveInfinity", n.PositiveInfinity), Of("number.negativeInfinity", n.NegativeInfinity));

        foreach (var (decimalName, groupName, decimalText, groupText) in new[]
                 {
                     ("decimal", "group", number.Decimal, number.Group),
                     ("currencyDecimal", "currencyGroup", number.CurrencyDecimal, number.CurrencyGroup),
                     ("percentDecimal", "percentGroup", number.PercentDecimal, number.PercentGroup),
                 })
        {
            if (groupText.Length > 0 && decimalText == groupText)
                throw Refused($"number.{decimalName} and number.{groupName} must differ, and both are '{decimalText}'");
        }

        var d = table.Date;
        var months = Of("date.months", d.Months);
        var abbreviatedMonths = Of("date.abbreviatedMonths", d.AbbreviatedMonths);
        // A month's name beside a day follows its name where the culture has no genitive form of its own.
        string[] Beside(string names, string beside, string[] ownNames, string[] ownBeside, string[] givenNames) =>
            members.TryGetValue(beside, out var given) ? (string[])given
            : members.ContainsKey(names) && ownNames.AsSpan().SequenceEqual(ownBeside) ? givenNames
            : ownBeside;

        var date = new HeldDateConventions(
            Of("date.shortDate", d.ShortDate), Of("date.longDate", d.LongDate), Of("date.shortTime", d.ShortTime), Of("date.longTime", d.LongTime),
            Of("date.fullDateTime", d.FullDateTime), Of("date.monthDay", d.MonthDay), Of("date.yearMonth", d.YearMonth),
            Of("date.am", d.Am), Of("date.pm", d.Pm), Of("date.dateSeparator", d.DateSeparator), Of("date.timeSeparator", d.TimeSeparator),
            Of("date.firstDayOfWeek", d.FirstDayOfWeek), Of("date.calendarWeekRule", d.CalendarWeekRule),
            Of("date.days", d.Days), Of("date.abbreviatedDays", d.AbbreviatedDays), Of("date.shortestDays", d.ShortestDays),
            months, abbreviatedMonths,
            Beside("date.months", "date.genitiveMonths", d.Months, d.GenitiveMonths, months),
            Beside("date.abbreviatedMonths", "date.abbreviatedGenitiveMonths", d.AbbreviatedMonths, d.AbbreviatedGenitiveMonths, abbreviatedMonths));
        return new(number, date);
    }

    private static Carried Made(string held, string name, IReadOnlyDictionary<string, object> members) =>
        new(HeldCulture.Held(new CultureWithConventions(held, name), Applied(held, members)), held, members);

    /// <summary>What the name <paramref name="name"/> carries. A name that is not the one written for what it
    /// holds is refused: there is one name for each value, so two names never mean the same culture.</summary>
    private static Carried Parsed(string name)
    {
        var lower = name.ToLowerInvariant();
        var at = lower.IndexOf(ConventionsName.Marker, StringComparison.Ordinal);
        if (at < 0) throw Malformed(name);
        var held = HeldName(name[..at]);
        var subtags = lower[(at + ConventionsName.Marker.Length)..].Split('-');
        if (subtags.Where((subtag, index) => subtag.Length is 0 or > 8 || (subtag.Length < 8 && index < subtags.Length - 1)).Any())
            throw Malformed(name);
        if (BytesOf(string.Concat(subtags)) is not { } bytes) throw Malformed(name);

        Dictionary<string, object> members;
        JsonDocument document;
        try
        {
            document = JsonDocument.Parse(new UTF8Encoding(encoderShouldEmitUTF8Identifier: false, throwOnInvalidBytes: true).GetString(bytes));
        }
        catch (Exception refusal) when (refusal is JsonException or ArgumentException)
        {
            throw Malformed(name);
        }
        using (document)
        {
            try
            {
                members = Checked(document.RootElement);
            }
            catch (InvalidOperationException)
            {
                // System.Text.Json refuses a text it cannot write as UTF-16 only when the text is asked for.
                throw Malformed(name);
            }
        }
        var written = NameOf(held, members);
        if (!string.Equals(written, name, StringComparison.OrdinalIgnoreCase)) throw Malformed(name);
        return Made(held, written, members);
    }

    /// <summary>The culture the name <paramref name="name"/> carries, read-only, the same object for the same name.</summary>
    /// <exception cref="ArgumentException">The name is not one written for a Held Culture's conventions.</exception>
    internal static CultureInfo Read(string name) => Known.GetOrAdd(name, static given => Parsed(given)).Culture;

    /// <summary><paramref name="culture"/> with <paramref name="conventions"/>: <c>HeldCultures.With</c>.</summary>
    internal static CultureInfo With(CultureInfo culture, CultureConventions conventions)
    {
        ArgumentNullException.ThrowIfNull(culture);
        ArgumentNullException.ThrowIfNull(conventions);
        var under = ConventionsName.Of(culture) is { } carried ? Known.GetOrAdd(carried, static given => Parsed(given)) : null;
        var held = under?.Base ?? HeldName(culture.Name);
        if (under is null && culture.DateTimeFormat.Calendar is not GregorianCalendar)
            throw Refused($"'{culture.Name}' was given another calendar than the Gregorian, which the Culture Table does not describe");

        var members = Checked(conventions);
        if (under is not null)
        {
            foreach (var (path, value) in under.Members)
                members.TryAdd(path, value);
        }
        if (members.Count == 0) return HeldCulture.Of(CultureInfo.GetCultureInfo(held));
        var name = NameOf(held, members);
        return Known.GetOrAdd(name, static (written, made) => Made(made.held, written, made.members), (held, members)).Culture;
    }

    /// <summary>The name <paramref name="culture"/> is known to a Script Core by: <c>HeldCultures.NameOf</c>.</summary>
    internal static string NameOf(CultureInfo culture)
    {
        ArgumentNullException.ThrowIfNull(culture);
        return ConventionsName.Of(culture) is { } carried ? Read(carried).ToString() : culture.Name;
    }

    /// <summary>The culture of a name a Script Core takes: <c>HeldCultures.Named</c>.</summary>
    internal static CultureInfo Named(string name)
    {
        ArgumentNullException.ThrowIfNull(name);
        return ConventionsName.Says(name) ? Read(name) : CultureInfo.GetCultureInfo(name);
    }

    /// <summary>
    /// A Held Culture that carries conventions. Its <see cref="CultureInfo.Name"/> is the Held Culture's, so .NET
    /// reads it as that culture (its comparison of text, its casing, its parent), and it writes itself as the name
    /// that carries the conventions, which is how <see cref="ConventionsName.Of"/> knows one. A clone is of this
    /// type too, and so is still read with the conventions it was made with.
    /// </summary>
    private sealed class CultureWithConventions(string held, string name) : CultureInfo(held, useUserOverride: false)
    {
        /// <summary>The name that carries the conventions.</summary>
        public override string ToString() => name;

        /// <summary>Whether <paramref name="value"/> is the same Held Culture with the same conventions. A plain
        /// culture of the same name is another culture.</summary>
        public override bool Equals(object? value) => value is CultureWithConventions other && other.ToString() == name;

        /// <inheritdoc/>
        public override int GetHashCode() => StringComparer.Ordinal.GetHashCode(name);
    }
}
