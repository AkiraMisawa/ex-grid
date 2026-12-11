using System.Text.RegularExpressions;
using ExGrid.Docs.Layout;
using Xunit;

namespace ExGrid.Docs.Markdown.Tests;

/// <summary>The site as it stands, written once for every test here.</summary>
public sealed class WrittenSite : IAsyncLifetime
{
    internal IReadOnlyList<TextFile> Files { get; private set; } = [];

    internal TextFile File(string path) => Files.Single(f => f.Path == path);

    public async ValueTask InitializeAsync() => Files = await new SiteAsText().WriteAsync();

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;
}

/// <summary>
/// The Docs Site written as text (ADR-0110): every page of the site as it stands is drawn outside a
/// browser and written as Markdown. These hold on each push what the release's publish would otherwise
/// be the first to find: a page that cannot be written, a link that leads to no file, a page no list
/// names.
/// </summary>
public partial class SiteAsTextTests(WrittenSite site) : IClassFixture<WrittenSite>
{
    private static readonly string[] PageRoutes = DocsNav.Groups
        .SelectMany(g => g.Links)
        .Where(l => l.Kind == DocsLinkKind.Page)
        .Select(l => l.Href)
        .ToArray();

    [Fact]  // ADR-0110: every page the navigation lists is written, beside its route
    public void Every_page_the_navigation_lists_is_written()
    {
        Assert.NotEmpty(PageRoutes);
        foreach (var route in PageRoutes)
        {
            var file = site.File(PageAsText.FileOf(route));
            Assert.StartsWith("# ", file.Text);
            Assert.True(file.Text.Length > 400, $"{file.Path} holds almost nothing: {file.Text}");
        }
        Assert.Equal("index.md", PageAsText.FileOf(""));
    }

    [Fact]  // ADR-0110: llms.txt leads to every page, in the navigation's order, and to nothing unwritten
    public void The_index_lists_every_page_once()
    {
        var index = site.File(PageAsText.Index).Text;

        var listed = SiteLink().Matches(index).Select(m => m.Groups["path"].Value).Where(p => p.EndsWith(".md", StringComparison.Ordinal)).ToArray();
        Assert.Equal(PageRoutes.Select(PageAsText.FileOf), listed);
        Assert.StartsWith("# ExGrid\n\n> ", index);
        Assert.Contains($"]({DocsBuild.Site}{PageAsText.Whole})", index);
    }

    [Fact]  // ADR-0110: a link from one file of text to another leads to a file that was written
    public void Every_link_between_the_files_leads_to_a_written_file()
    {
        var written = site.Files.Select(f => f.Path).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var broken = new List<string>();
        foreach (var file in site.Files)
        {
            foreach (Match link in SiteLink().Matches(file.Text))
            {
                var path = link.Groups["path"].Value;
                if ((path.EndsWith(".md", StringComparison.Ordinal) || path.EndsWith(".txt", StringComparison.Ordinal)) && !written.Contains(path))
                    broken.Add($"{file.Path} -> {path}");
            }
        }
        Assert.Empty(broken);
    }

    [Fact]  // ADR-0110: a link to a section names a heading the page it leads to has
    public void Every_link_to_a_section_names_a_section_of_its_page()
    {
        var anchors = SiteMap.Pages
            .SelectMany(p => p.Routes.Select(r => (File: PageAsText.FileOf(r), p.Sections)))
            .ToDictionary(x => x.File, x => x.Sections.Select(s => s.Anchor).ToHashSet(StringComparer.Ordinal), StringComparer.OrdinalIgnoreCase);
        var broken = new List<string>();
        foreach (var file in site.Files.Where(f => !f.Path.StartsWith(ApiSurface.Route + "/", StringComparison.Ordinal)))
        {
            foreach (Match link in SiteLink().Matches(file.Text))
            {
                var anchor = link.Groups["anchor"].Value;
                // The API reference's rows carry anchors of their own, one for each type, which no section names.
                if (anchor.Length == 0 || anchor.StartsWith("api-", StringComparison.Ordinal))
                    continue;
                if (anchors.TryGetValue(link.Groups["path"].Value, out var sections) && !sections.Contains(anchor))
                    broken.Add($"{file.Path} -> {link.Groups["path"].Value}#{anchor}");
            }
        }
        Assert.Empty(broken);
    }

    [Fact]  // ADR-0110: an Example is its code, whole, under Blazor and under React
    public void An_Example_is_written_as_its_code_under_both_frameworks()
    {
        var page = site.File("exgrid/clipboard.md").Text;

        Assert.Contains("In Blazor, under the built-in Chrome:\n\n`NumericHeaders.razor`\n\n```razor\n<ExGrid TRow=", page);
        Assert.Contains("In React, under the built-in Chrome:\n\n`NumericHeaders.tsx`\n\n```tsx\n", page);
        Assert.Contains("The same Example under MudBlazor's Chrome is [NumericHeadersMud.razor](", page);
        Assert.Contains("The same Example under Mantine's Chrome is [NumericHeadersMantine.tsx](", page);
        Assert.DoesNotContain("Show code", page);
    }

    [Fact]  // ADR-0110: a file several Examples of a page read is written whole once
    public void A_file_several_Examples_share_is_written_once_on_a_page()
    {
        foreach (var file in site.Files.Where(f => f.Path.EndsWith(".md", StringComparison.Ordinal)))
        {
            var repeated = CodeFile().Matches(file.Text)
                .GroupBy(m => m.Value)
                .Where(g => g.Count() > 1)
                .Select(g => g.First().Groups["name"].Value)
                .ToArray();
            Assert.True(repeated.Length == 0, $"{file.Path} writes {string.Join(", ", repeated)} whole more than once.");
        }
        Assert.Contains("`Trade.cs`, shown above on this page.", site.File("exgrid.md").Text);
    }

    [Fact]  // ADR-0110: every public type has a page of its own, and the API reference leads to it
    public void Every_public_type_has_its_own_page()
    {
        var reference = site.File(PageAsText.FileOf(ApiSurface.Route)).Text;

        Assert.NotEmpty(ApiSurface.Types);
        foreach (var type in ApiSurface.Types)
        {
            var path = PageAsText.FileOf(PageAsText.ApiRoute(type));
            Assert.StartsWith($"# `{type.Name}`", site.File(path).Text);
            Assert.Contains($"]({DocsBuild.Site}{path})", reference);
        }
        var grid = site.File("reference/api/exgrid-components-exgrid-1.md").Text;
        Assert.Contains("| `Columns` | `IReadOnlyList<GridColumn<TRow>>` |", grid);
    }

    [Fact]  // ADR-0110: nothing of the screen's frame is left in the text
    public void No_control_and_no_frame_is_left_in_a_page()
    {
        foreach (var file in site.Files.Where(f => f.Path.EndsWith(".md", StringComparison.Ordinal)))
        {
            var prose = Fence().Replace(file.Text, "");
            Assert.DoesNotContain("On this page", prose);
            Assert.DoesNotContain("Source of this page", prose);
            Assert.DoesNotMatch(Tag(), InlineCode().Replace(prose, ""));
        }
    }

    [Fact]  // ADR-0110: the one file holds every page the index lists
    public void The_whole_holds_every_listed_page()
    {
        var whole = site.File(PageAsText.Whole).Text;

        foreach (var route in PageRoutes)
            Assert.Contains(site.File(PageAsText.FileOf(route)).Text, whole);
    }

    [Fact]  // ADR-0110: a page's text names its neighbours by their own files, a Showcase by its address
    public void An_address_names_a_file_of_text_where_the_page_has_one()
    {
        Assert.Equal($"{DocsBuild.Site}exgrid/clipboard.md#paste", SiteAsText.Address("exgrid/clipboard#paste", "exgrid"));
        Assert.Equal($"{DocsBuild.Site}index.md", SiteAsText.Address("", "exgrid"));
        Assert.Equal($"{DocsBuild.Site}exgrid.md#api", SiteAsText.Address("#api", "exgrid"));
        Assert.Equal($"{DocsBuild.Site}showcase/blotter?chrome=mud", SiteAsText.Address("showcase/blotter?chrome=mud", "exgrid"));
        Assert.Equal($"{DocsBuild.Site}figures/grid-anatomy.png", SiteAsText.Address("figures/grid-anatomy.png", "exgrid"));
        Assert.Equal("https://example.org/x", SiteAsText.Address("https://example.org/x", "exgrid"));
        Assert.Throws<InvalidOperationException>(() => SiteAsText.Address("exgrid/no-such-page", "exgrid"));
    }

    // A link to a file of the site: its path under the site's base, and its anchor.
    [GeneratedRegex(@"\]\(https://akiramisawa\.github\.io/ex-grid/(?<path>[^)#?\s]*)(\?[^)#\s]*)?(#(?<anchor>[^)\s]*))?\)")]
    private static partial Regex SiteLink();

    // A file written whole: its name on a line of its own, and its fenced code.
    [GeneratedRegex(@"(?m)^`(?<name>[^`\n]+)`\n\n(?<fence>`{3,})[a-z]*\n(.|\n)*?\n\k<fence>$")]
    private static partial Regex CodeFile();

    [GeneratedRegex(@"(?m)^(?<fence>`{3,})[a-z]*\n(.|\n)*?\n\k<fence>$")]
    private static partial Regex Fence();

    [GeneratedRegex(@"(`+)[^`\n]*?\1")]
    private static partial Regex InlineCode();

    // An element's tag standing in prose. A table's cell breaks its lines with <br>, and that alone is meant;
    // a "<" the prose itself holds is written "\<", which is no tag.
    [GeneratedRegex(@"(?<!\\)<(?!br>)/?[a-zA-Z][a-zA-Z0-9-]*(\s[^<>]*)?>")]
    private static partial Regex Tag();
}
