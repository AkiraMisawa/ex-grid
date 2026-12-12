using System.Reflection;
using System.Text;
using AngleSharp.Dom;
using AngleSharp.Html.Parser;
using ExGrid.Docs.Layout;
using ExGrid.Docs.Shared;
using Microsoft.AspNetCore.Components;
using Microsoft.AspNetCore.Components.Web;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.JSInterop;
using MudBlazor.Services;

namespace ExGrid.Docs.Markdown;

/// <summary>A file of the site written as text.</summary>
/// <param name="Path">Its path under the site's files: <c>exgrid/clipboard.md</c>, <c>llms.txt</c>.</param>
/// <param name="Text">What it holds.</param>
internal sealed record TextFile(string Path, string Text);

/// <summary>
/// The Docs Site written as text (ADR-0110): each page the navigation lists as a Markdown file beside
/// its route, each public type's API table as a page of its own, <c>llms.txt</c>, which lists them for
/// a reader pointed at the site, and <c>llms-full.txt</c>, every page in one file.
/// <para>
/// A page is not translated from its source. It is drawn, by the components that draw it in a browser,
/// with <see cref="PageAsText"/> cascading and no script to call, and what it drew is written as
/// Markdown. So the text says what the page says, API tables and Release Notes included, and a page
/// that cannot be written fails here, by name, rather than being published with a part missing.
/// </para>
/// </summary>
internal sealed class SiteAsText
{
    private static readonly Assembly Site = typeof(DocsState).Assembly;

    // The pages a reader reads: every routed page but those that fill the window with a product and
    // carry no prose (the Showcases and the figures, under the bare layout) and the page for an address
    // that has none.
    private static readonly IReadOnlyList<(SitePage Page, Type Component)> Pages = SiteMap.Pages
        .Select(page => (Page: page, Component: ComponentOf(page)))
        .Where(x => x.Component.GetCustomAttribute<LayoutAttribute>()?.LayoutType != typeof(BareLayout)
            && !x.Page.Route.Contains('{', StringComparison.Ordinal))
        .ToArray();

    private static readonly HashSet<string> TextRoutes = Pages
        .SelectMany(x => x.Page.Routes)
        .Concat(ApiSurface.Types.Select(PageAsText.ApiRoute))
        .ToHashSet(StringComparer.OrdinalIgnoreCase);

    private readonly HtmlParser _parser = new();

    /// <summary>Every file, in the navigation's order; the two lists last.</summary>
    public async Task<IReadOnlyList<TextFile>> WriteAsync()
    {
        // Every page that cannot be written is named, not only the first: one run says all there is to fix.
        var refused = new List<string>();
        var pages = new List<(SitePage Page, TextFile File)>();
        foreach (var (page, component) in Pages)
        {
            try
            {
                pages.Add((page, await PageAsync(page, component)));
            }
            catch (InvalidOperationException e)
            {
                refused.Add(e.Message);
            }
        }
        var types = new List<TextFile>();
        foreach (var type in ApiSurface.Types)
        {
            try
            {
                types.Add(await TypeAsync(type));
            }
            catch (InvalidOperationException e)
            {
                refused.Add(e.Message);
            }
        }
        if (refused.Count > 0)
            throw new InvalidOperationException($"{refused.Count} of the site's pages cannot be written as text, so none is (ADR-0110).\n\n{string.Join("\n\n", refused)}");

        var listed = Listed(pages);
        return
        [
            .. listed.Select(x => x.File),
            .. types,
            new(PageAsText.Index, Index(listed)),
            new(PageAsText.Whole, Whole(listed)),
        ];
    }

    private async Task<TextFile> PageAsync(SitePage page, Type component)
    {
        try
        {
            var body = Parse(await DrawAsync(component, page.Route, []));
            var heading = body.QuerySelector("h1")
                ?? throw new InvalidOperationException("It has no title: a page's first heading names its file.");
            var writer = new MarkdownWriter(href => Address(href, page.Route));
            var title = writer.WriteLine(heading);
            heading.Remove();
            body.QuerySelector(".docs-page-product")?.Remove();

            var text = new StringBuilder();
            text.Append("# ").Append(title).Append("\n\n");
            text.Append("> ").Append(page.Product is null ? "" : page.Product + " · ")
                .Append("The documentation of ").Append(AsOf).Append(". ")
                .Append($"[This page in a browser]({DocsBuild.Site}{page.Route}). ")
                .Append($"[Every page as Markdown]({DocsBuild.Site}{PageAsText.Index}).\n\n");
            text.Append(writer.Write(body)).Append('\n');
            return new TextFile(PageAsText.FileOf(page.Route), text.ToString());
        }
        catch (Exception e) when (e is not OutOfMemoryException)
        {
            throw new InvalidOperationException($"{page.Path} (/{page.Route}) cannot be written as text. {e.Message}", e);
        }
    }

    // A public type's API table, the one a press on its name opens on the API reference.
    private async Task<TextFile> TypeAsync(ApiType type)
    {
        var route = PageAsText.ApiRoute(type);
        try
        {
            var writer = new MarkdownWriter(href => Address(href, route));
            var text = new StringBuilder();
            text.Append("# `").Append(type.Name).Append("`\n\n");
            text.Append($"> {Capitalised(type.Kind)} of the package `{type.Package}`, in the namespace `{type.Namespace}`, ")
                .Append("as of ").Append(AsOf).Append(". ")
                .Append($"[The API reference]({DocsBuild.Site}{PageAsText.FileOf(ApiSurface.Route)}) lists every public type. ")
                .Append($"[Every page as Markdown]({DocsBuild.Site}{PageAsText.Index}).\n\n");
            if (type.Summary is { Length: > 0 } summary)
            {
                // The shipped documentation's paragraphs are apart by a break of its own.
                var paragraphs = summary.Split(" <br /> ", StringSplitOptions.RemoveEmptyEntries).Select(p => $"<p>{p}</p>");
                text.Append(writer.Write(Parse(string.Concat(paragraphs)))).Append("\n\n");
            }
            if (ApiSurface.ShownOn(type) is { } shown)
                text.Append($"Described on [{MarkdownWriter.Escaped(shown.Title)}]({Address(shown.Href, route)}).\n\n");
            var table = await DrawAsync(typeof(ApiTable), route, new() { ["Type"] = type.Type, ["ShowTitle"] = false });
            text.Append(writer.Write(Parse(table))).Append('\n');
            return new TextFile(PageAsText.FileOf(route), text.ToString());
        }
        catch (Exception e) when (e is not OutOfMemoryException)
        {
            throw new InvalidOperationException($"The API table of {type.Unbound} cannot be written as text. {e.Message}", e);
        }
    }

    // Draws a component as the site would at the route, with PageAsText cascading. Nothing is run in a
    // browser, so a component that calls a script while it draws fails the page: it cannot be said.
    private static async Task<string> DrawAsync(Type component, string route, Dictionary<string, object?> parameters)
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddMudServices();
        services.AddSingleton<IJSRuntime, NoScript>();
        services.AddSingleton<FrameworkMemory>();
        services.AddScoped<DocsState>();
        services.AddScoped<NavigationManager>(_ => new FixedNavigation(DocsBuild.Site, route));
        await using var provider = services.BuildServiceProvider();
        await using var renderer = new HtmlRenderer(provider, provider.GetRequiredService<ILoggerFactory>());
        RenderFragment page = builder =>
        {
            builder.OpenComponent(0, component);
            builder.AddMultipleAttributes(1, parameters.Select(p => new KeyValuePair<string, object>(p.Key, p.Value!)));
            builder.CloseComponent();
        };
        var cascade = ParameterView.FromDictionary(new Dictionary<string, object?>
        {
            [nameof(CascadingValue<PageAsText>.Value)] = new PageAsText(),
            [nameof(CascadingValue<PageAsText>.IsFixed)] = true,
            [nameof(CascadingValue<PageAsText>.ChildContent)] = page,
        });
        return await renderer.Dispatcher.InvokeAsync(async () =>
            (await renderer.RenderComponentAsync<CascadingValue<PageAsText>>(cascade)).ToHtmlString());
    }

    private IElement Parse(string html)
    {
        var body = _parser.ParseDocument("<!DOCTYPE html><html><body>" + html + "</body></html>").Body!;
        foreach (var screen in body.QuerySelectorAll("." + MarkdownWriter.ScreenOnly).ToArray())
            screen.Remove();
        return body;
    }

    /// <summary>
    /// The address a link on the page at <paramref name="here"/> carries in its text: whole, since a
    /// file read alone has no base. A page written as text is named by its Markdown file; a page that
    /// only runs (a Showcase) and a file of the site by their own address; an address outside the site
    /// is kept. One that names no page of the site is refused.
    /// </summary>
    internal static string Address(string href, string here)
    {
        if (href.StartsWith("https://", StringComparison.Ordinal) || href.StartsWith("http://", StringComparison.Ordinal)
            || href.StartsWith("mailto:", StringComparison.Ordinal))
            return href;
        var cut = href.IndexOfAny(['?', '#']);
        var path = (cut < 0 ? href : href[..cut]).Trim('/');
        var rest = cut < 0 ? "" : href[cut..];
        var anchor = rest.Contains('#', StringComparison.Ordinal) ? rest[rest.IndexOf('#', StringComparison.Ordinal)..] : "";
        if (cut == 0 && href[0] == '#')
            return DocsBuild.Site + PageAsText.FileOf(here) + anchor;
        if (TextRoutes.Contains(path))
            return DocsBuild.Site + PageAsText.FileOf(path) + anchor;
        if (SiteMap.Find(path) is not null || System.IO.Path.HasExtension(path))
            return DocsBuild.Site + path + rest;
        throw new InvalidOperationException($"A link leads to '{href}', which is no page of the site and no file of it.");
    }

    // What the text is the documentation of, as the site's frame states it (ADR-0110).
    internal static string AsOf => DocsBuild.Kind switch
    {
        DocsBuildKind.Tag => $"version {DocsBuild.Version}{(DocsBuild.Prerelease ? ", a prerelease" : "")}",
        DocsBuildKind.Branch => $"the branch {DocsBuild.Branch} at {DocsBuild.ShortCommit}, which holds changes that are in no published version yet",
        DocsBuildKind.Experiment => $"an experiment, the branch {DocsBuild.Branch} at {DocsBuild.ShortCommit}, which is in no published version",
        _ => "a local build, which may hold changes that are in no published version",
    };

    // The pages in the navigation's order, each once; a page the navigation does not list would be a
    // file nothing leads to, and the site's build already refuses one.
    private static List<(DocsGroup Group, DocsLink Link, SitePage Page, TextFile File)> Listed(List<(SitePage Page, TextFile File)> pages)
    {
        var listed = new List<(DocsGroup, DocsLink, SitePage, TextFile)>();
        foreach (var group in DocsNav.Groups)
        {
            foreach (var link in group.Links.Where(l => l.Kind == DocsLinkKind.Page))
            {
                var found = pages.FindIndex(p => p.Page.Routes.Contains(link.Href, StringComparer.OrdinalIgnoreCase));
                if (found < 0)
                    throw new InvalidOperationException($"The navigation lists '{link.Href}' as a page, and no page written as text has that route.");
                listed.Add((group, link, pages[found].Page, pages[found].File));
            }
        }
        var unlisted = pages.Where(p => !listed.Any(l => l.Item3 == p.Page)).Select(p => p.Page.Path).ToArray();
        if (unlisted.Length > 0)
            throw new InvalidOperationException($"No group of the navigation lists {string.Join(", ", unlisted)}, so {PageAsText.Index} would not lead to them.");
        return listed;
    }

    // llms.txt, in the shape llmstxt.org gives: a title, a summary, what a reader needs to know before
    // it follows a link, then the links by section, with what need not be read under "Optional".
    private static string Index(List<(DocsGroup Group, DocsLink Link, SitePage Page, TextFile File)> listed)
    {
        var text = new StringBuilder();
        text.Append("# ExGrid\n\n");
        text.Append("> ").Append(LlmsText.Summary).Append("\n\n");
        foreach (var paragraph in LlmsText.Notes(AsOf))
            text.Append(paragraph).Append("\n\n");
        foreach (var group in DocsNav.Groups)
        {
            var links = group.Links.Where(l => l.Kind != DocsLinkKind.Showcase).ToList();
            if (links.Count == 0)
                continue;
            text.Append("## ").Append(group.Title).Append("\n\n");
            foreach (var link in links)
            {
                var page = listed.FirstOrDefault(l => l.Link == link);
                text.Append(page.File is null
                    ? $"- [{link.Title}]({link.Url})"
                    : $"- [{link.Title}]({DocsBuild.Site}{page.File.Path}){(page.Page.Lead is { Length: > 0 } lead ? ": " + lead : "")}");
                text.Append('\n');
            }
            text.Append('\n');
        }
        text.Append("## Optional\n\n");
        text.Append($"- [{PageAsText.Whole}]({DocsBuild.Site}{PageAsText.Whole}): every page above in one file\n");
        foreach (var link in DocsNav.Groups.SelectMany(g => g.Links).Where(l => l.Kind == DocsLinkKind.Showcase))
            text.Append($"- [{link.Title}]({DocsBuild.Site}{link.Href}): a Showcase, which runs in a browser and has no text\n");
        return text.ToString();
    }

    private static string Whole(List<(DocsGroup Group, DocsLink Link, SitePage Page, TextFile File)> listed)
    {
        var text = new StringBuilder();
        text.Append("# ExGrid: the documentation in one file\n\n");
        text.Append("> ").Append(LlmsText.Summary).Append("\n\n");
        text.Append($"Every page [{PageAsText.Index}]({DocsBuild.Site}{PageAsText.Index}) lists, one after another, as of {AsOf}. ")
            .Append("Each begins with a line of the form `# <title>` and names its own address under it. ")
            .Append("The API reference's page for each type is not here: the API reference links them.\n");
        foreach (var page in listed)
            text.Append("\n---\n\n").Append(page.File.Text);
        return text.ToString();
    }

    private static string Capitalised(string text) => text.Length == 0 ? text : char.ToUpperInvariant(text[0]) + text[1..];

    private static Type ComponentOf(SitePage page) =>
        Site.GetTypes().SingleOrDefault(t => t.GetCustomAttributes<RouteAttribute>().Any(r => r.Template.Trim('/').Equals(page.Route, StringComparison.OrdinalIgnoreCase)))
        ?? throw new InvalidOperationException($"No component of the site has the route '/{page.Route}' the site map gives {page.Path}.");

    // A page drawn to be written runs in no browser: a script it calls has nothing to answer it.
    private sealed class NoScript : IJSRuntime
    {
        public ValueTask<TValue> InvokeAsync<TValue>(string identifier, object?[]? args) =>
            throw new InvalidOperationException($"The page calls the script '{identifier}' while it draws, and a page written as text runs none.");

        public ValueTask<TValue> InvokeAsync<TValue>(string identifier, CancellationToken cancellationToken, object?[]? args) =>
            InvokeAsync<TValue>(identifier, args);
    }

    // The page's own address, and nowhere to go from it.
    private sealed class FixedNavigation : NavigationManager
    {
        public FixedNavigation(string site, string route) => Initialize(site, site + route);

        protected override void NavigateToCore(string uri, bool forceLoad) =>
            throw new InvalidOperationException($"The page navigates to '{uri}' while it draws, and a page written as text stays where it is.");
    }
}
