using System.Globalization;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using ExGrid.CultureTable;

// The Culture Table's writer (ADR-0510). Run on the flake's .NET, from dotnet/:
//
//   write <repository root>         writes the table, as this runtime holds each Held Culture, into
//                                   tests/cases/data/held-cultures.json, the table every other copy is held to;
//                                   packages/pivot-engine/src/culture/culture-table.ts; and
//                                   dotnet/src/Shared/Cultures/HeldCultureTable.cs
//   differences <repository root>   says where this runtime's cultures differ from the table, and changes nothing:
//                                   what a newer ICU, or Windows' own data, would change
//
// A table written again is a change to what the family shows, and is read as one: its diff is the change.
return args switch
{
    ["write", var root] => Table.Write(root),
    ["differences", var root] => Table.Differences(root),
    _ => Usage(),
};

static int Usage()
{
    Console.Error.WriteLine("usage: ExGrid.CultureTable write <repository root> | differences <repository root>");
    return 2;
}

internal static class Table
{
    // Gregorian cultures written in Latin digits, specific and neutral. A culture the table does not hold is
    // read from the host by the C# engines, and refused by name by the TypeScript engines.
    private static readonly string[] Names =
    [
        "en", "en-US", "en-GB", "en-AU", "en-CA", "en-IE", "en-IN", "en-NZ", "en-SG", "en-ZA",
        "de", "de-DE", "de-AT", "de-CH", "fr", "fr-FR", "fr-BE", "fr-CA", "fr-CH",
        "es", "es-ES", "es-MX", "es-US", "it", "it-IT", "it-CH", "pt", "pt-BR", "pt-PT",
        "nl", "nl-NL", "nl-BE", "sv", "sv-SE", "da", "da-DK", "nb", "nb-NO", "fi", "fi-FI",
        "pl", "pl-PL", "cs", "cs-CZ", "sk", "sk-SK", "hu", "hu-HU", "ro", "ro-RO", "el", "el-GR",
        "ru", "ru-RU", "uk", "uk-UA", "tr", "tr-TR", "he", "he-IL", "id", "id-ID", "vi", "vi-VN",
        "ja", "ja-JP", "ko", "ko-KR", "zh", "zh-CN", "zh-HK", "zh-SG", "zh-TW", "zh-Hans", "zh-Hant",
        // The three other Gregorian cultures of tests/GlyphWidths' corpus, whose strings are measured (ADR-0016).
        "en-PH", "en-NG", "az-Latn-AZ",
    ];

    private const string Invariant = "invariant";
    private const string TablePath = "tests/cases/data/held-cultures.json";
    private const string ScriptPath = "packages/pivot-engine/src/culture/culture-table.ts";
    private const string SharpPath = "dotnet/src/Shared/Cultures/HeldCultureTable.cs";

    // The members of a date the TypeScript table holds; the C# one also holds the rest (Extra).
    private static readonly string[] ScriptDate =
    [
        "shortDate", "longDate", "shortTime", "longTime", "fullDateTime", "monthDay", "yearMonth", "am", "pm",
        "dateSeparator", "timeSeparator", "era", "useGenitive",
    ];

    private static readonly string[] ScriptNames =
        ["days", "abbreviatedDays", "months", "abbreviatedMonths", "genitiveMonths", "abbreviatedGenitiveMonths"];

    private static readonly JsonSerializerOptions Compact = new()
    {
        Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
    };

    private static readonly JsonSerializerOptions Indented = new()
    {
        Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        WriteIndented = true,
    };

    public static int Write(string root)
    {
        var cultures = Read();
        var table = new JsonObject
        {
            ["about"] = "The Culture Table (ADR-0510): the number and date conventions of each Held Culture, as .NET held them "
                + "on the ICU named under `source` when dotnet/tools/culture-table wrote this file. The C# engines and the "
                + "TypeScript engines read their own generated copies (dotnet/src/Shared/Cultures/HeldCultureTable.cs, "
                + "packages/pivot-engine/src/culture/culture-table.ts), and each is held to this file. Never edited by hand: "
                + "`dotnet run --project tools/culture-table -- write ..` from dotnet/ writes all three, and the diff is "
                + "the change in what the family shows.",
            ["kind"] = "heldCultures",
            ["source"] = new JsonObject { ["runtime"] = RuntimeInformation.FrameworkDescription, ["icu"] = IcuVersion() },
            ["cultures"] = cultures,
        };
        File.WriteAllText(Path.Combine(root, TablePath), table.ToJsonString(Indented) + "\n", new UTF8Encoding(false));
        File.WriteAllText(Path.Combine(root, ScriptPath), Script(cultures), new UTF8Encoding(false));
        File.WriteAllText(Path.Combine(root, SharpPath), Sharp(cultures, (JsonObject)table["source"]!), new UTF8Encoding(false));
        Console.WriteLine($"Wrote {cultures.Count} cultures from {RuntimeInformation.FrameworkDescription} on ICU {IcuVersion()}.");
        return 0;
    }

    public static int Differences(string root)
    {
        var table = JsonNode.Parse(File.ReadAllText(Path.Combine(root, TablePath)))!.AsObject();
        var held = table["cultures"]!.AsObject();
        var source = table["source"]!.AsObject();
        Console.WriteLine($"The table: {(string?)source["runtime"]} on ICU {(string?)source["icu"]}. "
            + $"This runtime: {RuntimeInformation.FrameworkDescription} on ICU {IcuVersion()}, {RuntimeInformation.OSDescription}"
            + (AppContext.TryGetSwitch("System.Globalization.UseNls", out var nls) && nls ? ", reading Windows' NLS data." : "."));
        var here = Read(lenient: true);
        var count = 0;
        foreach (var (name, expected) in held)
        {
            if (here[name] is not JsonObject actual)
            {
                Console.WriteLine($"{name}: this runtime does not hold it as the table names it.");
                count++;
                continue;
            }
            foreach (var part in new[] { "number", "date" })
            {
                foreach (var (member, value) in expected![part]!.AsObject())
                {
                    var now = actual[part]![member];
                    if (JsonNode.DeepEquals(value, now)) continue;
                    Console.WriteLine($"{name}: {part}.{member} is {Show(now)} here, and {Show(value)} in the table.");
                    count++;
                }
            }
        }
        Console.WriteLine(count == 0 ? "This runtime's cultures are the table's." : $"{count} difference(s). The table is unchanged.");
        return 0;
    }

    // A string with what it cannot show spelt out: a space of another width, or a mark, reads as its code point.
    private static string Show(JsonNode? node)
    {
        var json = node?.ToJsonString(Compact) ?? "nothing";
        var text = new StringBuilder();
        foreach (var rune in json.EnumerateRunes())
        {
            var category = Rune.GetUnicodeCategory(rune);
            if (rune.Value != ' ' && category is UnicodeCategory.SpaceSeparator or UnicodeCategory.Format or UnicodeCategory.Control
                or UnicodeCategory.NonSpacingMark || rune.Value is 0x2019 or 0x2212)
                text.Append("\\u{").Append(rune.Value.ToString("X4", CultureInfo.InvariantCulture)).Append('}');
            else
                text.Append(rune.ToString());
        }
        return text.ToString();
    }

    private static JsonObject Read(bool lenient = false)
    {
        var cultures = new JsonObject { [Invariant] = CultureEntry.Of(CultureInfo.InvariantCulture) };
        foreach (var name in Names)
        {
            CultureInfo culture;
            try
            {
                culture = CultureInfo.GetCultureInfo(name);
            }
            catch (CultureNotFoundException) when (lenient)
            {
                continue;
            }
            if (culture.Name != name)
            {
                if (lenient) continue;
                throw new InvalidOperationException($"The culture '{name}' is named '{culture.Name}' on this runtime.");
            }
            if (culture.Calendar is not GregorianCalendar)
            {
                if (lenient) continue;
                throw new InvalidOperationException($"The culture '{name}' does not use the Gregorian calendar.");
            }
            cultures[name] = CultureEntry.Of(culture);
        }
        return cultures;
    }

    // The TypeScript table, as dotnet/tools/pivot-oracle wrote it until ADR-0510: a block or a list of names many
    // cultures share is written once and named, so the table holds each distinct convention once.
    private static string Script(JsonObject cultures)
    {
        var shared = new Dictionary<string, string>(StringComparer.Ordinal);
        var declarations = new StringBuilder();
        string Share(string prefix, JsonNode node)
        {
            var json = node.ToJsonString(Compact);
            if (!shared.TryGetValue(json, out var name))
            {
                name = prefix + shared.Count.ToString(CultureInfo.InvariantCulture);
                shared.Add(json, name);
                declarations.Append("const ").Append(name).Append(" = ").Append(json).Append(";\n");
            }
            return name;
        }

        var entries = new StringBuilder();
        foreach (var (name, culture) in cultures)
        {
            var number = Share("n", culture!["number"]!);
            var date = culture["date"]!.AsObject();
            var scalars = new JsonObject();
            foreach (var member in ScriptDate) scalars[member] = date[member]!.DeepClone();
            entries.Append("    ").Append(name == Invariant ? Invariant : "'" + name + "'").Append(": { number: ").Append(number)
                .Append(", date: { ...").Append(Share("d", scalars));
            foreach (var member in ScriptNames)
                entries.Append(", ").Append(member).Append(": ").Append(Share("a", date[member]!));
            entries.Append(" } },\n");
        }

        var text = new StringBuilder();
        text.Append("""
            // Generated by dotnet/tools/culture-table (`dotnet run --project tools/culture-table -- write ..` from dotnet/):
            // the number and date conventions of each Held Culture (ADR-0510), as .NET holds them on Linux, ICU's data,
            // and as tests/cases/data/held-cultures.json records them. Edit the generator, not this file.

            import type { CultureData } from './culture-data';


            """);
        text.Append(declarations).Append('\n');
        text.Append("""
            /** The cultures the engine formats in, by their .NET names; `invariant` is .NET's InvariantCulture. */
            export const cultureTable: Readonly<Record<string, CultureData>> = {

            """);
        text.Append(entries).Append("};\n");
        return text.ToString();
    }

    // The C# table: each distinct block and list once, then each culture by its name.
    private static string Sharp(JsonObject cultures, JsonObject source)
    {
        var shared = new Dictionary<string, string>(StringComparer.Ordinal);
        var declarations = new StringBuilder();
        string Share(string prefix, string type, string expression)
        {
            if (!shared.TryGetValue(expression, out var name))
            {
                name = prefix + shared.Count.ToString(CultureInfo.InvariantCulture);
                shared.Add(expression, name);
                declarations.Append("    private static readonly ").Append(type).Append(' ').Append(name).Append(" = ").Append(expression).Append(";\n");
            }
            return name;
        }
        string List(JsonNode node) => Share("A", "string[]", "[" + string.Join(", ", node.AsArray().Select(item => Literal((string)item!))) + "]");
        string Sizes(JsonNode node) => Share("G", "int[]", "[" + string.Join(", ", node.AsArray().Select(item => ((int)item!).ToString(CultureInfo.InvariantCulture))) + "]");
        static string Whole(JsonNode node) => ((int)node).ToString(CultureInfo.InvariantCulture);

        var entries = new StringBuilder();
        foreach (var (name, culture) in cultures)
        {
            if (name == Invariant) continue; // .NET's InvariantCulture is the same on every machine: it is read as it is.
            var n = culture!["number"]!.AsObject();
            var d = culture["date"]!.AsObject();
            var number = Share("N", "HeldNumberConventions", "new("
                + string.Join(", ",
                    Literal((string)n["decimal"]!), Literal((string)n["group"]!), Sizes(n["groupSizes"]!), Whole(n["digits"]!),
                    Whole(n["negativePattern"]!), Literal((string)n["negativeSign"]!), Literal((string)n["positiveSign"]!),
                    Literal((string)n["currencyDecimal"]!), Literal((string)n["currencyGroup"]!), Sizes(n["currencyGroupSizes"]!),
                    Whole(n["currencyDigits"]!), Literal((string)n["currencySymbol"]!), Whole(n["currencyPositivePattern"]!),
                    Whole(n["currencyNegativePattern"]!), Literal((string)n["percentDecimal"]!), Literal((string)n["percentGroup"]!),
                    Sizes(n["percentGroupSizes"]!), Whole(n["percentDigits"]!), Literal((string)n["percentSymbol"]!),
                    Literal((string)n["perMilleSymbol"]!), Whole(n["percentPositivePattern"]!), Whole(n["percentNegativePattern"]!),
                    Literal((string)n["nan"]!), Literal((string)n["positiveInfinity"]!), Literal((string)n["negativeInfinity"]!))
                + ")");
            var date = Share("D", "HeldDateConventions", "new("
                + string.Join(", ",
                    Literal((string)d["shortDate"]!), Literal((string)d["longDate"]!), Literal((string)d["shortTime"]!),
                    Literal((string)d["longTime"]!), Literal((string)d["fullDateTime"]!), Literal((string)d["monthDay"]!),
                    Literal((string)d["yearMonth"]!), Literal((string)d["am"]!), Literal((string)d["pm"]!),
                    Literal((string)d["dateSeparator"]!), Literal((string)d["timeSeparator"]!), Whole(d["firstDayOfWeek"]!),
                    Whole(d["calendarWeekRule"]!), List(d["days"]!), List(d["abbreviatedDays"]!), List(d["shortestDays"]!),
                    List(d["months"]!), List(d["abbreviatedMonths"]!), List(d["genitiveMonths"]!), List(d["abbreviatedGenitiveMonths"]!))
                + ")");
            entries.Append("        [").Append(Literal(name)).Append("] = new(").Append(number).Append(", ").Append(date).Append("),\n");
        }

        var text = new StringBuilder();
        text.Append("""
            // <auto-generated/>
            // Generated by dotnet/tools/culture-table (`dotnet run --project tools/culture-table -- write ..` from dotnet/):
            // the number and date conventions of each Held Culture (ADR-0510), as .NET holds them on Linux, ICU's data,
            // and as tests/cases/data/held-cultures.json records them. Edit the generator, not this file.
            #nullable enable

            using System.Collections.Frozen;

            namespace ExGrid.Cultures;

            internal static partial class HeldCultureTable
            {
                /// <summary>What the table was written from.</summary>

            """);
        text.Append("    internal const string Source = ").Append(Literal($"{(string?)source["runtime"]} on ICU {(string?)source["icu"]}")).Append(";\n\n");
        text.Append(declarations).Append('\n');
        text.Append("""
                /// <summary>Each Held Culture's conventions, by its .NET name, whatever its case.</summary>
                internal static readonly FrozenDictionary<string, HeldCultureConventions> Cultures = new Dictionary<string, HeldCultureConventions>
                {

            """);
        text.Append(entries);
        text.Append("""
                }.ToFrozenDictionary(StringComparer.OrdinalIgnoreCase);
            }

            """);
        return text.ToString();
    }

    // A C# string literal: printable ASCII as it is, everything else by its code units, so the file reads the same
    // in any editor and a space of another width is seen.
    private static string Literal(string value)
    {
        var text = new StringBuilder("\"");
        foreach (var c in value)
        {
            if (c is '"' or '\\') text.Append('\\').Append(c);
            else if (c is >= ' ' and <= '~') text.Append(c);
            else text.Append("\\u").Append(((int)c).ToString("X4", CultureInfo.InvariantCulture));
        }
        return text.Append('"').ToString();
    }

    // The ICU this runtime loaded, by its library's name; .NET has no member that says it.
    private static string IcuVersion()
    {
        _ = CultureInfo.GetCultureInfo("en-US").CompareInfo.Compare("a", "b");
        if (OperatingSystem.IsLinux())
        {
            foreach (var line in File.ReadLines("/proc/self/maps"))
            {
                var at = line.IndexOf("libicuuc.so.", StringComparison.Ordinal);
                if (at >= 0) return line[(at + "libicuuc.so.".Length)..].Trim();
            }
        }
        return "the platform's";
    }
}
