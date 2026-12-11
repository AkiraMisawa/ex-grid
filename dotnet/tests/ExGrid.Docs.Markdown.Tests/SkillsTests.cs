using System.Text.RegularExpressions;
using Xunit;

namespace ExGrid.Docs.Markdown.Tests;

/// <summary>
/// The skills a Consumer's coding agent installs from <c>skills/</c> (ADR-0541). A skill is prose nobody
/// compiles, so what can be held is held here: that each is a skill a tool can install, and that every
/// page it sends an agent to is a page the site writes.
/// </summary>
public partial class SkillsTests(WrittenSite site) : IClassFixture<WrittenSite>
{
    private static readonly (string Name, string Text)[] Skills = Directory
        .GetDirectories(Path.Combine(RepositoryRoot(), "skills"))
        .Order(StringComparer.Ordinal)
        .Select(d => (Path.GetFileName(d), File.ReadAllText(Path.Combine(d, "SKILL.md")).ReplaceLineEndings("\n")))
        .ToArray();

    [Fact]  // ADR-0541: a skill is named as its folder is, and says when it is used
    public void Every_skill_names_itself_as_its_folder_and_says_when_it_is_used()
    {
        Assert.NotEmpty(Skills);
        foreach (var (name, text) in Skills)
        {
            var head = FrontMatter().Match(text);
            Assert.True(head.Success, $"skills/{name}/SKILL.md does not begin with front matter");
            var fields = Field().Matches(head.Groups["body"].Value).ToDictionary(m => m.Groups["key"].Value, m => m.Groups["value"].Value.Trim());

            Assert.Equal(name, fields["name"]);
            Assert.Matches("^[a-z0-9]+(-[a-z0-9]+)*$", name);
            Assert.InRange(name.Length, 1, 64);
            Assert.InRange(fields["description"].Length, 1, 1024);
            Assert.Contains("Use when", fields["description"]);
        }
    }

    [Fact]  // ADR-0541: a page a skill sends an agent to is a page the site writes, and its section one the page has
    public void Every_page_a_skill_names_is_written()
    {
        var written = site.Files.Select(f => f.Path).ToHashSet(StringComparer.Ordinal);
        var anchors = SiteMap.Pages
            .SelectMany(p => p.Routes.Select(r => (File: PageAsText.FileOf(r), p.Sections)))
            .ToDictionary(x => x.File, x => x.Sections.Select(s => s.Anchor).ToHashSet(StringComparer.Ordinal), StringComparer.Ordinal);
        var broken = new List<string>();
        foreach (var (name, text) in Skills)
        {
            var addresses = SiteAddress().Matches(text);
            Assert.NotEmpty(addresses);
            foreach (Match address in addresses)
            {
                var path = address.Groups["path"].Value;
                var anchor = address.Groups["anchor"].Value;
                if (!written.Contains(path))
                    broken.Add($"skills/{name} -> {path}");
                else if (anchor.Length > 0 && !anchors[path].Contains(anchor))
                    broken.Add($"skills/{name} -> {path}#{anchor}");
            }
        }
        Assert.Empty(broken);
    }

    private static string RepositoryRoot()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null && !File.Exists(Path.Combine(directory.FullName, "dotnet", "ExGrid.slnx")))
            directory = directory.Parent;
        return directory?.FullName ?? throw new InvalidOperationException($"No dotnet/ExGrid.slnx above {AppContext.BaseDirectory}.");
    }

    [GeneratedRegex(@"\A---\n(?<body>(.|\n)*?)\n---\n")]
    private static partial Regex FrontMatter();

    [GeneratedRegex(@"(?m)^(?<key>[a-z-]+):(?<value>.*)$")]
    private static partial Regex Field();

    // An address of the site in a skill's prose or in a link, up to what cannot be part of one. A trailing
    // full stop ends a sentence, not an address.
    [GeneratedRegex(@"https://akiramisawa\.github\.io/ex-grid/(?<path>[A-Za-z0-9/_.-]*[A-Za-z0-9])(#(?<anchor>[A-Za-z0-9-]+))?")]
    private static partial Regex SiteAddress();
}
