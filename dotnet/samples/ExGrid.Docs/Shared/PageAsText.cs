namespace ExGrid.Docs;

/// <summary>
/// That a page is being drawn to be written as text (ADR-0110), cascaded to it by what writes the
/// site's pages as Markdown (ExGrid.Docs.Markdown), one for each page. A reader of text can run nothing
/// and press nothing, so a part that would run a component, or offer a control that opens something,
/// writes out what the control would have shown: an Example its code under every framework, the API
/// reference a link to each type's own page. In a browser nothing cascades it, and every part draws
/// as it always has.
/// </summary>
public sealed class PageAsText
{
    private readonly HashSet<string> _shown = new(StringComparer.Ordinal);

    /// <summary>
    /// Whether this is the first time the page shows <paramref name="source"/>. A file several of a
    /// page's Examples read, such as the rows they share, is written whole once and named after that:
    /// in a browser a reader opens the tab they want, and a text that repeated each file under every
    /// Example would be mostly repetition.
    /// </summary>
    public bool ShowsFirst(ExampleSource source) => _shown.Add(source.Path);

    /// <summary>The site's own file that holds a page as Markdown, relative to the site's base:
    /// <c>exgrid/clipboard.md</c>, and <c>index.md</c> for the start page.</summary>
    /// <param name="route">The page's route, relative to the site's base.</param>
    public static string FileOf(string route) => (route.Length == 0 ? "index" : route) + ".md";

    /// <summary>The file that lists every page written as Markdown, for a reader pointed at the site.</summary>
    public const string Index = "llms.txt";

    /// <summary>Every page written as Markdown in one file.</summary>
    public const string Whole = "llms-full.txt";

    /// <summary>The route a type's own API page is written at: <c>reference/api/exgrid-components-exgrid-1</c>.</summary>
    internal static string ApiRoute(ApiType type) => $"{ApiSurface.Route}/{type.Anchor["api-".Length..]}";
}
