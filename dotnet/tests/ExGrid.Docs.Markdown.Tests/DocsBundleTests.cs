using System.Text;
using System.Text.Json;
using ExGrid.Mcp;
using Xunit;

namespace ExGrid.Docs.Markdown.Tests;

/// <summary>
/// The documentation as the one file an MCP server carries (ADR-0540). The servers of both languages
/// read this file and nothing else, so what is held here is the file: that the cases' small site is
/// bundled as its committed bundle says, and that the site as it stands is bundled into something the
/// server reads whole, every page and every section of it.
/// </summary>
public class DocsBundleTests(WrittenSite site) : IClassFixture<WrittenSite>
{
    private static readonly string Cases = Path.Combine(RepositoryRoot(), "tests", "cases", "mcp");

    [Fact]  // ADR-0540: the bundle the servers' shared cases read is what the tool writes for the cases' site
    public void The_cases_bundle_is_what_the_tool_writes_for_the_cases_site()
    {
        var written = DocsBundle.Write(DocsBundle.Written(Path.Combine(Cases, "site")), DocsBuild.Site, "the cases' site", bound: 900);

        var committed = File.ReadAllText(Path.Combine(Cases, "bundle", "bundle.json"));
        Assert.True(written == committed,
            "tests/cases/mcp/bundle/bundle.json is not what the tool writes for tests/cases/mcp/site. Write it again, from dotnet/: "
            + "dotnet run --project samples/ExGrid.Docs.Markdown -- --bundle-of ../tests/cases/mcp/site \"the cases' site\" 900 ../tests/cases/mcp/bundle/bundle.json "
            + "and then the answers of tests/cases/mcp/calls.json, which packages/mcp/test/calls.test.ts says how to write.");
    }

    [Fact]  // ADR-0540: the same text is bundled into the same bytes, so the two packages carry one file
    public void The_same_text_is_bundled_the_same_way_twice()
    {
        Assert.Equal(DocsBundle.Write(site.Files, DocsBuild.Site, "a test"), DocsBundle.Write([.. site.Files.Reverse()], DocsBuild.Site, "a test"));
    }

    [Fact]  // ADR-0540: every page the site writes is a page of the bundle, under its name, with its text whole
    public void Every_page_written_is_in_the_bundle_whole()
    {
        using var bundle = JsonDocument.Parse(DocsBundle.Write(site.Files, DocsBuild.Site, "a test"));

        var pages = bundle.RootElement.GetProperty("pages").EnumerateArray()
            .ToDictionary(p => p.GetProperty("name").GetString()! + ".md", p => p.GetProperty("text").GetString(), StringComparer.Ordinal);
        var written = site.Files.Where(f => f.Path.EndsWith(".md", StringComparison.Ordinal)).ToList();
        Assert.Equal(written.Count, pages.Count);
        foreach (var file in written)
            Assert.Equal(file.Text, pages[file.Path]);
        Assert.Equal(site.File(PageAsText.Index).Text, bundle.RootElement.GetProperty("index").GetString());
    }

    [Fact]  // ADR-0540: the server reads the site's bundle, and answers every page and every section of it: none is refused, none is cut
    public void The_server_reads_every_page_and_every_section_of_the_site()
    {
        var text = DocsBundle.Write(site.Files, DocsBuild.Site, "a test");
        var docs = new Mcp.Docs(Encoding.UTF8.GetBytes(text));
        using var bundle = JsonDocument.Parse(text);
        var pages = bundle.RootElement.GetProperty("pages").EnumerateArray().Select(p => (Name: p.GetProperty("name").GetString()!, Text: p.GetProperty("text").GetString()!)).ToList();
        var bound = bundle.RootElement.GetProperty("bound").GetInt32();
        Assert.Equal(DocsBundle.Bound, bound);

        foreach (var (name, whole) in pages)
        {
            var answer = docs.ReadPage(name, null);
            Assert.False(answer.Refused, answer.Text);
            if (whole.Length <= bound)
                Assert.Equal(whole, answer.Text);
        }
        var sections = 0;
        foreach (var section in bundle.RootElement.GetProperty("sections").EnumerateArray())
        {
            var (name, whole) = pages[section[0].GetInt32()];
            var anchor = section[5].GetString()!;
            if (anchor.Length == 0)
                continue;
            sections++;
            var answer = docs.ReadPage(name, anchor);
            Assert.False(answer.Refused, answer.Text);
            // What a section is answered with begins at its heading, wherever the bound falls.
            var heading = whole[section[2].GetInt32()..].Split('\n')[0];
            Assert.StartsWith("#", heading, StringComparison.Ordinal);
            Assert.Contains("\n\n" + heading + "\n", answer.Text, StringComparison.Ordinal);
        }
        Assert.True(sections > 500, $"The site's bundle holds {sections} sections, where its pages have many more headings than that.");
    }

    [Fact]  // ADR-0540: a name from code and plain words each find the section that is about them first
    public void A_search_of_the_site_finds_what_a_reader_would_expect_first()
    {
        var docs = new Mcp.Docs(Encoding.UTF8.GetBytes(DocsBundle.Write(site.Files, DocsBuild.Site, "a test")));

        Assert.Contains("\n1. exgrid/clipboard#copy | ", docs.SearchDocs("CopyAnswer", null, 3).Text, StringComparison.Ordinal);
        Assert.Contains("\n1. exgrid/selection#driving-the-grid-from-a-script | ", docs.SearchDocs("settled mark playwright", null, 3).Text, StringComparison.Ordinal);
        Assert.Contains("\n1. reference/api/exgrid-gridcolumn-1 | ", docs.SearchDocs("GridColumn", "Reference", 3).Text, StringComparison.Ordinal);
    }

    private static string RepositoryRoot()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null && !File.Exists(Path.Combine(directory.FullName, "dotnet", "ExGrid.slnx")))
            directory = directory.Parent;
        return directory?.FullName ?? throw new InvalidOperationException($"No dotnet/ExGrid.slnx above {AppContext.BaseDirectory}.");
    }
}
