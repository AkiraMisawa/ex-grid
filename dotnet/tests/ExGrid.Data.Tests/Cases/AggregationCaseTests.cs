using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using Xunit;

namespace ExGrid.Data.Tests.Cases;

/// <summary>
/// The shared Aggregation cases (<c>tests/cases/data/aggregation.json</c>; ADR-0060, ADR-0130, DA-18), run
/// against ExGrid.Data's <see cref="AggregateAccumulator"/>: each case's values are folded in, and what every one
/// of the eleven Aggregations answers is held to the case. The Script Core's runners hold <c>@ex-grid/data</c>'s
/// accumulator, the Selection Summary and ExPivot's columns to the same answers. With
/// <c>EXGRID_WRITE_DATA_CASES=1</c>, the runner writes what ExGrid.Data answers into each case instead.
/// </summary>
public class AggregationCaseTests
{
    private static readonly string Root = Path.Combine(AppContext.BaseDirectory, "cases", "data");

    private static bool Writing => Environment.GetEnvironmentVariable("EXGRID_WRITE_DATA_CASES") == "1";

    private static readonly Lock WriteGate = new();

    public static TheoryData<string, string> Cases()
    {
        var rows = new TheoryData<string, string>();
        foreach (var path in Directory.GetFiles(Root, "*.json").Order(StringComparer.Ordinal))
        {
            var document = Read(path);
            if ((string?)document["kind"] != "aggregation")
                continue;
            foreach (var entry in document["cases"]!.AsArray())
                rows.Add(Path.GetFileName(path), (string)entry!["name"]!);
        }
        return rows;
    }

    [Theory, MemberData(nameof(Cases))] // ADR-0060 / ADR-0130 / DA-18: every Aggregation answers as the case says
    public void Aggregation_case(string file, string name)
    {
        var entry = Read(Path.Combine(Root, file))["cases"]!.AsArray().Single(c => (string?)c!["name"] == name)!.AsObject();
        var accumulator = new AggregateAccumulator();
        foreach (var value in entry["values"]!.AsArray())
            Fold(accumulator, value!);
        var answers = new JsonObject();
        foreach (var aggregation in Enum.GetValues<Aggregation>())
            answers[JsonNamingPolicy.CamelCase.ConvertName(aggregation.ToString())] = Written(accumulator.Read(aggregation));
        if (Writing)
        {
            Write(file, name, answers);
            return;
        }
        var expected = entry["is"]!.AsObject();
        Assert.True(JsonNode.DeepEquals(expected, answers), $"Expected {expected.ToJsonString()}, answered {answers.ToJsonString()}.");
    }

    // A value as a case writes it: {"exact": "1.5"} an exact number, {"double": 0.1} or {"double": "Infinity"} a
    // double, "other" a value that is not a number, "error" an error value.
    private static void Fold(AggregateAccumulator accumulator, JsonNode value)
    {
        if (value is JsonValue word)
        {
            switch ((string?)word)
            {
                case "other":
                    accumulator.AddOther();
                    return;
                case "error":
                    accumulator.AddError();
                    return;
                default:
                    throw new InvalidOperationException($"A case's value is \"other\", \"error\" or an object, not {value.ToJsonString()}.");
            }
        }
        var written = value.AsObject();
        if (written["exact"] is { } exact)
        {
            accumulator.AddExact(decimal.Parse((string)exact!, NumberStyles.AllowLeadingSign | NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture));
            return;
        }
        var number = written["double"] ?? throw new InvalidOperationException($"A case's value names no kind: {value.ToJsonString()}.");
        accumulator.AddDouble(number.GetValueKind() == JsonValueKind.String
            ? double.Parse((string)number!, CultureInfo.InvariantCulture)
            : number.GetValue<double>());
    }

    // An answer as a case writes it: "empty", {"error": "divideByZero"}, {"exact": "1.5"} or {"double": 0.1}.
    private static JsonNode Written(AggregateResult result)
    {
        if (result.IsEmpty)
            return JsonValue.Create("empty");
        if (result.Error != AggregateError.None)
            return new JsonObject { ["error"] = JsonNamingPolicy.CamelCase.ConvertName(result.Error.ToString()) };
        if (result.Exact is { } exact)
            return new JsonObject { ["exact"] = exact.ToString(CultureInfo.InvariantCulture) };
        return new JsonObject { ["double"] = result.Number };
    }

    private static JsonObject Read(string path) => JsonNode.Parse(File.ReadAllText(path))!.AsObject();

    // Writes the answers into the case of the source file, which the output copy was made from.
    private static void Write(string file, string name, JsonObject answers)
    {
        lock (WriteGate)
        {
            var source = Path.Combine(SourceRoot(), file);
            var document = Read(source);
            var entry = document["cases"]!.AsArray().Single(c => (string?)c!["name"] == name)!.AsObject();
            entry["is"] = answers;
            File.WriteAllText(source, document.ToJsonString(new JsonSerializerOptions
            {
                WriteIndented = true,
                IndentSize = 2,
                Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
            }) + "\n");
        }
    }

    private static string SourceRoot()
    {
        for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
        {
            if (File.Exists(Path.Combine(dir.FullName, "dotnet", "ExGrid.slnx")))
                return Path.Combine(dir.FullName, "tests", "cases", "data");
        }
        throw new InvalidOperationException("The repository holding dotnet/ExGrid.slnx is not above the test's directory.");
    }
}
