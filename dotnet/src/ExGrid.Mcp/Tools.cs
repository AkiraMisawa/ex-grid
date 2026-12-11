using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace ExGrid.Mcp;

/// <summary>What an argument of a tool is: text, or a whole number between two bounds.</summary>
internal enum ArgumentKind
{
    /// <summary>Text.</summary>
    Text,

    /// <summary>A whole number from <see cref="Tools.Least"/> to <see cref="Tools.Most"/>.</summary>
    Count,
}

/// <summary>One argument of a tool.</summary>
internal sealed record Argument(string Name, ArgumentKind Kind, bool Needed, string Description);

/// <summary>A tool as <c>tools/list</c> names it.</summary>
internal sealed record ToolDefinition(string Name, string Title, string Description, IReadOnlyList<Argument> Arguments);

/// <summary>
/// The three tools as a client is told of them, and a call's arguments read (ADR-0540 section 4).
/// <c>@ex-grid/mcp</c> says the same names, titles, descriptions and schemas, and
/// <c>tests/cases/mcp/tools.json</c> holds both to them. The SDK checks no argument: a call is checked
/// here, so that what is refused, and in which words, is the same from either server.
/// </summary>
internal static class Tools
{
    /// <summary>The fewest sections <c>search_docs</c> answers.</summary>
    internal const int Least = 1;

    /// <summary>The most sections <c>search_docs</c> answers.</summary>
    internal const int Most = 50;

    /// <summary>How many sections <c>search_docs</c> answers when it is not told.</summary>
    internal const int UnlessSaid = 10;

    private static readonly Argument Product = new(
        "product",
        ArgumentKind.Text,
        Needed: false,
        "A group of pages, as list_pages heads it: \"ExGrid\", \"ExSheet\", \"ExPivot\", \"Reference\". Only that group is answered.");

    /// <summary>The tools, in the order they are listed.</summary>
    internal static readonly IReadOnlyList<ToolDefinition> All =
    [
        new(
            "list_pages",
            "List the pages of the ExGrid documentation",
            "Lists every page of the documentation of the ExGrid family (ExGrid, ExSheet, ExPivot, ExChart and ExBoard: "
                + "Excel-like components for React and for Blazor) with what each page covers, after a few lines on what to know "
                + "before reading. The text is of the one version this server was started at, and it is carried in the package: "
                + "nothing is fetched. Start here when you do not know which page holds an answer.",
            [Product]),
        new(
            "search_docs",
            "Search the ExGrid documentation",
            "Finds the sections of the ExGrid family's documentation that say most about the words of a query, best first: "
                + "each with its page, its heading and its size. A name from code finds its section and its type "
                + "(\"GridColumn\", \"onCellEdit\", \"CopyAnswer\"), and so do plain words (\"paste refuses\", \"pinned columns\"). "
                + "It answers where to read, not the text: read a section with read_page.",
            [
                new(
                    "query",
                    ArgumentKind.Text,
                    Needed: true,
                    "Words or names to find, in English. A section that holds more of them comes first."),
                Product,
                new(
                    "limit",
                    ArgumentKind.Count,
                    Needed: false,
                    $"How many sections to answer, from {Whole(Least)} to {Whole(Most)}. {Whole(UnlessSaid)} unless said."),
            ]),
        new(
            "read_page",
            "Read a page of the ExGrid documentation",
            "Answers a page of the ExGrid family's documentation as Markdown, or one section of it: the prose, every Example's "
                + "code under Blazor and under React, and the tables of parameters. Nothing is cut: a page too large to answer at once "
                + "is answered as its lead and the list of its sections, each of which is then read by its name.",
            [
                new(
                    "page",
                    ArgumentKind.Text,
                    Needed: true,
                    "The page's name as list_pages and search_docs give it: \"exgrid/clipboard\", or a .NET type's, "
                        + "\"reference/api/exgrid-gridcolumn-1\". A name with \"#\" and a section after it reads that section."),
                new(
                    "section",
                    ArgumentKind.Text,
                    Needed: false,
                    "A section of the page, by the name search_docs gives after \"#\" and a page's list of sections gives first: "
                        + "\"copy\". It is answered with the sections under it."),
            ]),
    ];

    /// <summary>The JSON Schema of a tool's arguments, as <c>tools/list</c> carries it.</summary>
    internal static JsonObject SchemaOf(ToolDefinition tool)
    {
        var properties = new JsonObject();
        foreach (var argument in tool.Arguments)
        {
            properties.Add(argument.Name, argument.Kind == ArgumentKind.Text
                ? new JsonObject { ["type"] = "string", ["description"] = argument.Description }
                : new JsonObject { ["type"] = "integer", ["minimum"] = Least, ["maximum"] = Most, ["description"] = argument.Description });
        }
        return new JsonObject
        {
            ["type"] = "object",
            ["properties"] = properties,
            ["required"] = new JsonArray([.. tool.Arguments.Where(argument => argument.Needed).Select(argument => (JsonNode)argument.Name)]),
            ["additionalProperties"] = false,
        };
    }

    /// <summary>Whether a tool of this name is listed.</summary>
    internal static bool Has(string name) => All.Any(tool => string.Equals(tool.Name, name, StringComparison.Ordinal));

    /// <summary>
    /// Answers a call of the tool named <paramref name="name"/> with what the client sent as its arguments,
    /// which is <see langword="null"/> when it sent none. An argument the tool does not take, one of the wrong
    /// kind and a needed one that is missing are each refused in a sentence that says what the tool takes. A
    /// JSON <c>null</c> for an argument is the argument not given.
    /// </summary>
    internal static Answer Call(Docs docs, string name, JsonElement? given)
    {
        if (given is { ValueKind: not JsonValueKind.Object })
            return Docs.Refusal($"The arguments of {Named(name).Name} are an object: {Takes(Named(name))}.");
        return Call(docs, name, given is { } arguments ? arguments.EnumerateObject().Select(argument => KeyValuePair.Create(argument.Name, argument.Value)) : []);
    }

    /// <summary>Answers a call with its arguments as the SDK hands them over: each name with what was sent for it.</summary>
    internal static Answer Call(Docs docs, string name, IEnumerable<KeyValuePair<string, JsonElement>> given)
    {
        var tool = Named(name);
        // A name written twice is read as its last, which is how the other server's language reads an object.
        var sent = new Dictionary<string, JsonElement>(StringComparer.Ordinal);
        foreach (var (argument, value) in given)
            sent[argument] = value;
        // The first in the order of their characters' codes, so that which of two is named does not depend
        // on the order a client wrote them in.
        var unknown = sent.Keys.Where(key => !tool.Arguments.Any(argument => string.Equals(argument.Name, key, StringComparison.Ordinal)))
            .Order(StringComparer.Ordinal).FirstOrDefault();
        if (unknown is not null)
            return Docs.Refusal($"{tool.Name} takes no \"{unknown}\": {Takes(tool)}.");
        var text = new Dictionary<string, string>(StringComparer.Ordinal);
        var counts = new Dictionary<string, int>(StringComparer.Ordinal);
        foreach (var argument in tool.Arguments)
        {
            if (!sent.TryGetValue(argument.Name, out var value) || value.ValueKind == JsonValueKind.Null)
            {
                if (argument.Needed)
                    return Docs.Refusal($"{tool.Name} needs \"{argument.Name}\": {Takes(tool)}.");
                continue;
            }
            if (argument.Kind == ArgumentKind.Text)
            {
                if (value.ValueKind != JsonValueKind.String || value.GetString() is not { } said)
                    return Docs.Refusal($"\"{argument.Name}\" is text, written in quotes.");
                text.Add(argument.Name, said);
            }
            else
            {
                // Read as the other server's language reads a number, so that 2.0 is the whole number 2 to both.
                if (value.ValueKind != JsonValueKind.Number || !value.TryGetDouble(out var number) || !double.IsInteger(number)
                    || number < Least || number > Most)
                    return Docs.Refusal($"\"{argument.Name}\" is a whole number from {Whole(Least)} to {Whole(Most)}.");
                counts.Add(argument.Name, (int)number);
            }
        }
        return tool.Name switch
        {
            "list_pages" => docs.ListPages(text.GetValueOrDefault("product")),
            "search_docs" => docs.SearchDocs(text["query"], text.GetValueOrDefault("product"), counts.TryGetValue("limit", out var limit) ? limit : UnlessSaid),
            "read_page" => docs.ReadPage(text["page"], text.GetValueOrDefault("section")),
            _ => throw new InvalidOperationException($"Internal: the tool {tool.Name} has no answer."),
        };
    }

    private static ToolDefinition Named(string name) =>
        All.FirstOrDefault(candidate => string.Equals(candidate.Name, name, StringComparison.Ordinal))
            ?? throw new ArgumentException($"Internal: no tool is named {name}.", nameof(name));

    // What a tool takes, as a refusal ends: it takes "query" (needed), "product" and "limit".
    private static string Takes(ToolDefinition tool)
    {
        var names = tool.Arguments.Select(argument => $"\"{argument.Name}\"{(argument.Needed ? " (needed)" : "")}").ToList();
        return names.Count == 1 ? $"it takes {names[0]}" : $"it takes {string.Join(", ", names.Take(names.Count - 1))} and {names[^1]}";
    }

    private static string Whole(int number) => number.ToString(CultureInfo.InvariantCulture);
}
