using System.Text.Json;

namespace ExGrid.Mcp.Tests;

/// <summary>The files of <c>tests/cases/mcp</c>, which <c>@ex-grid/mcp</c>'s tests read as well.</summary>
internal static class Cases
{
    private static readonly string Root = Path.Combine(AppContext.BaseDirectory, "cases", "mcp");

    /// <summary>The documentation of the cases' small site, as the Docs tool bundled it.</summary>
    internal static Docs Docs { get; } = new(File.ReadAllBytes(Path.Combine(Root, "bundle", "bundle.json")));

    /// <summary>A file of the cases as text, with the line ends the repository writes.</summary>
    internal static string Text(string file) => File.ReadAllText(Path.Combine(Root, file)).ReplaceLineEndings("\n");

    /// <summary>A file of the cases as JSON.</summary>
    internal static JsonElement Json(string file)
    {
        using var document = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(Root, file)));
        return document.RootElement.Clone();
    }
}
