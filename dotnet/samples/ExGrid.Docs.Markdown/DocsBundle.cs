using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace ExGrid.Docs.Markdown;

/// <summary>
/// The documentation as one file a server carries (ADR-0540): every page's text, where each of its
/// sections lies, and for every term the sections that hold it with a weight. The MCP servers of both
/// languages read this file and nothing else, so what could differ between two searches, how the text
/// is split into terms and what a term in a heading is worth, is decided once, here.
/// </summary>
/// <remarks>
/// Every position is a count of UTF-16 code units from the start of the page's text, which is what a
/// string's index is in C# and in JavaScript alike. All arithmetic is on whole numbers.
/// </remarks>
internal static partial class DocsBundle
{
    /// <summary>The format's number, which a server refuses to read past.</summary>
    internal const int Format = 1;

    /// <summary>The most characters answered at once before a page is answered as its outline.</summary>
    internal const int Bound = 40_000;

    /// <summary>The group the pages of the .NET types are filed under: the navigation's group of the API reference.</summary>
    internal const string TypesGroup = "Reference";

    private const string TypesFolder = "reference/api/";

    // The length, in characters, up to which a section's own text counts a term as often as it holds it.
    private const int OrdinaryLength = 6_000;

    // Words every section holds, which would only add the section's length to its sum.
    private static readonly HashSet<string> StopWords = new(StringComparer.Ordinal)
    {
        "an", "and", "are", "as", "at", "be", "by", "can", "do", "does", "for", "from", "has", "have", "how", "if", "in",
        "is", "it", "its", "no", "not", "of", "on", "or", "so", "than", "that", "the", "then", "this", "to", "was", "what",
        "when", "which", "with",
    };

    /// <summary>The text already written into <paramref name="folder"/>: <c>llms.txt</c> and every page's Markdown under it.</summary>
    internal static IReadOnlyList<TextFile> Written(string folder) =>
    [
        .. Directory.EnumerateFiles(folder, "*", SearchOption.AllDirectories)
            .Where(f => f.EndsWith(".md", StringComparison.Ordinal) || Path.GetFileName(f) == PageAsText.Index)
            .Select(f => new TextFile(Path.GetRelativePath(folder, f).Replace('\\', '/'), File.ReadAllText(f).ReplaceLineEndings("\n")))
            .OrderBy(f => f.Path, StringComparer.Ordinal),
    ];

    /// <summary>
    /// The bundle of <paramref name="files"/>, the site as text: <c>llms.txt</c> and every page's
    /// Markdown. <c>llms-full.txt</c> is the pages a second time and is left out. The bundle carries
    /// <paramref name="bound"/>, which the servers read from it; only the cases' small site gives another.
    /// </summary>
    internal static string Write(IReadOnlyList<TextFile> files, string site, string asOf, int bound = Bound)
    {
        var index = files.SingleOrDefault(f => f.Path == PageAsText.Index)?.Text
            ?? throw new InvalidOperationException($"The text holds no {PageAsText.Index}, which names the pages and their order.");
        var texts = files.Where(f => f.Path.EndsWith(".md", StringComparison.Ordinal)).ToDictionary(f => f.Path, f => f.Text, StringComparer.Ordinal);

        // The pages in the order llms.txt lists them, each under its group, then the types by name.
        var groups = new List<string>();
        var pages = new List<Page>();
        var group = -1;
        foreach (var line in index.Split('\n'))
        {
            if (line.StartsWith("## ", StringComparison.Ordinal))
            {
                groups.Add(line[3..]);
                group = groups.Count - 1;
                continue;
            }
            foreach (Match link in ListedFile().Matches(line))
            {
                var path = link.Groups["path"].Value;
                if (!path.StartsWith(site, StringComparison.Ordinal) || !path.EndsWith(".md", StringComparison.Ordinal))
                    continue;
                var file = path[site.Length..];
                if (group < 0 || !texts.Remove(file, out var text))
                    throw new InvalidOperationException($"{PageAsText.Index} lists {file}, which is under no group, listed twice, or not written.");
                pages.Add(new Page(file[..^3], group, text));
            }
        }
        var typesGroup = groups.IndexOf(TypesGroup);
        foreach (var (file, text) in texts.OrderBy(t => t.Key, StringComparer.Ordinal))
        {
            if (!file.StartsWith(TypesFolder, StringComparison.Ordinal) || typesGroup < 0)
                throw new InvalidOperationException($"{file} is written, and {PageAsText.Index} does not list it under a group.");
            pages.Add(new Page(file[..^3], typesGroup, text));
        }

        // A server matches a name whatever the case of its letters, which holds while every name is small.
        if (pages.FirstOrDefault(p => p.Name != p.Name.ToLowerInvariant()) is { } capital)
            throw new InvalidOperationException($"The page {capital.Name} is named with a capital letter, where a server reads every name in small letters.");

        var sections = new List<Section>();
        var weights = new SortedDictionary<string, SortedDictionary<int, int>>(StringComparer.Ordinal);
        for (var p = 0; p < pages.Count; p++)
        {
            var page = pages[p];
            var found = Sections(page, p);
            page.Title = found[0].Heading;
            var prose = !page.Name.StartsWith(TypesFolder, StringComparison.Ordinal);
            foreach (var section in found)
            {
                var id = sections.Count;
                sections.Add(section);
                var own = page.Text[section.Start..section.OwnEnd];
                var sum = new Dictionary<string, int>(StringComparer.Ordinal);
                void Add(string term, int weight) => sum[term] = sum.GetValueOrDefault(term) + weight;

                // In prose and in an Example's code: once for each of the first three times in a section
                // of ordinary length, and in a longer one for each of the first three times in that many
                // characters of it, so that a section is not found for being long.
                if (prose)
                {
                    foreach (var counted in Terms(LinkTarget().Replace(own, "]")).GroupBy(t => t, StringComparer.Ordinal))
                    {
                        var weight = Math.Min(3, (int)((long)counted.Count() * OrdinaryLength / Math.Max(own.Length, OrdinaryLength)));
                        if (weight > 0)
                            Add(counted.Key, weight);
                    }
                }
                // Named in code in the running text, as a parameter, a type or a key is: the name whole,
                // and less for a word of it.
                var named = InlineCode().Matches(Fenced().Replace(own, "")).SelectMany(m => Words(m.Groups["code"].Value)).ToList();
                foreach (var term in named.Where(w => w.Whole).Select(w => w.Term).Distinct(StringComparer.Ordinal))
                    Add(term, 3);
                foreach (var term in named.Where(w => !w.Whole).Select(w => w.Term).Distinct(StringComparer.Ordinal))
                    Add(term, 1);
                // In the section's own heading, in a heading it lies under, and in the page's title.
                foreach (var term in Terms(section.Heading).Distinct(StringComparer.Ordinal))
                    Add(term, 8);
                foreach (var term in section.Path.SkipLast(1).SelectMany(Terms).Distinct(StringComparer.Ordinal))
                    Add(term, 3);
                if (section.Level > 1)
                {
                    foreach (var term in Terms(page.Title).Distinct(StringComparer.Ordinal))
                        Add(term, 2);
                }

                foreach (var (term, weight) in sum)
                {
                    if (StopWords.Contains(term))
                        continue;
                    if (!weights.TryGetValue(term, out var held))
                        weights[term] = held = [];
                    held[id] = weight;
                }
            }
        }

        var buffer = new MemoryStream();
        using (var json = new Utf8JsonWriter(buffer, new JsonWriterOptions { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping }))
        {
            json.WriteStartObject();
            json.WriteNumber("format", Format);
            json.WriteString("asOf", asOf);
            json.WriteString("site", site);
            json.WriteNumber("bound", bound);
            json.WriteString("index", index);
            json.WriteStartArray("groups");
            groups.ForEach(json.WriteStringValue);
            json.WriteEndArray();
            json.WriteStartArray("pages");
            foreach (var page in pages)
            {
                json.WriteStartObject();
                json.WriteString("name", page.Name);
                json.WriteString("title", page.Title);
                json.WriteNumber("group", page.Group);
                json.WriteBoolean("type", page.Name.StartsWith(TypesFolder, StringComparison.Ordinal));
                json.WriteString("text", page.Text);
                json.WriteEndObject();
            }
            json.WriteEndArray();
            // A section: its page, its heading's level, where it starts, where its own text ends, where
            // it ends with the sections under it, its anchor, and the headings it lies under and its own.
            json.WriteStartArray("sections");
            foreach (var section in sections)
            {
                json.WriteStartArray();
                json.WriteNumberValue(section.Page);
                json.WriteNumberValue(section.Level);
                json.WriteNumberValue(section.Start);
                json.WriteNumberValue(section.OwnEnd);
                json.WriteNumberValue(section.End);
                json.WriteStringValue(section.Anchor);
                json.WriteStartArray();
                foreach (var heading in section.Level > 1 ? section.Path : [])
                    json.WriteStringValue(heading);
                json.WriteEndArray();
                json.WriteEndArray();
            }
            json.WriteEndArray();
            // A term: the sections that hold it, each followed by its weight there, times how rare the term is.
            json.WriteStartObject("terms");
            foreach (var (term, held) in weights)
            {
                var rarity = Rarity(held.Count, sections.Count);
                json.WriteStartArray(term);
                foreach (var (id, weight) in held)
                {
                    json.WriteNumberValue(id);
                    json.WriteNumberValue(weight * rarity);
                }
                json.WriteEndArray();
            }
            json.WriteEndObject();
            json.WriteEndObject();
        }
        return Encoding.UTF8.GetString(buffer.ToArray());
    }

    /// <summary>
    /// The terms of <paramref name="text"/>, in order and with every repeat: each run of ASCII letters
    /// and digits in lower case, and, where the run is several words written as one (<c>CopyAnswer</c>,
    /// <c>utf8Text</c>), each of its parts too. A term of one character is left out. A server splits a
    /// query by this same rule, and it is the only rule the two share.
    /// </summary>
    internal static IEnumerable<string> Terms(string text) => Words(text).Select(w => w.Term);

    // The same terms, each with whether it is a run whole or a word of one.
    private static IEnumerable<(string Term, bool Whole)> Words(string text)
    {
        var start = -1;
        for (var i = 0; i <= text.Length; i++)
        {
            var inside = i < text.Length && IsLetterOrDigit(text[i]);
            if (inside && start < 0)
                start = i;
            if (inside || start < 0)
                continue;
            var run = text[start..i];
            start = -1;
            if (run.Length > 1)
                yield return (run.ToLowerInvariant(), true);
            var from = 0;
            var parts = new List<string>();
            for (var j = 1; j <= run.Length; j++)
            {
                if (j < run.Length && !Breaks(run, j))
                    continue;
                parts.Add(run[from..j]);
                from = j;
            }
            if (parts.Count < 2)
                continue;
            foreach (var part in parts.Where(part => part.Length > 1))
                yield return (part.ToLowerInvariant(), false);
        }
    }

    // A word ends in a run before a capital that follows a small letter or a digit, before a capital
    // that begins a word after capitals (the P of XMLParser), and between a letter and a digit.
    private static bool Breaks(string run, int at)
    {
        char before = run[at - 1], here = run[at];
        if (IsDigit(before) != IsDigit(here))
            return true;
        if (!IsUpper(here))
            return false;
        return !IsUpper(before) || (at + 1 < run.Length && IsLower(run[at + 1]));
    }

    private static bool IsUpper(char c) => c is >= 'A' and <= 'Z';

    private static bool IsLower(char c) => c is >= 'a' and <= 'z';

    private static bool IsDigit(char c) => c is >= '0' and <= '9';

    private static bool IsLetterOrDigit(char c) => IsUpper(c) || IsLower(c) || IsDigit(c);

    // How rare a term is, from 1 for one that half the sections hold to 6: one more for each time the
    // number of sections holding it can be doubled without passing the number of sections.
    private static int Rarity(int holding, int sections)
    {
        var rarity = 1;
        for (long reach = holding * 2L; reach <= sections && rarity < 6; reach *= 2)
            rarity++;
        return rarity;
    }

    // The sections of a page, the first being the page itself up to its first heading: a heading
    // outside a fence begins one, which ends before the next heading of its level or above.
    private static List<Section> Sections(Page page, int index)
    {
        var text = page.Text;
        var found = new List<Section>();
        var open = new List<Section>();
        var anchors = new HashSet<string>(StringComparer.Ordinal);
        string? fence = null;
        var at = 0;
        while (at < text.Length)
        {
            var end = text.IndexOf('\n', at);
            var line = end < 0 ? text[at..] : text[at..end];
            var next = end < 0 ? text.Length : end + 1;
            var mark = FenceMark().Match(line);
            if (fence is null && mark.Success)
            {
                fence = mark.Groups["fence"].Value;
            }
            else if (fence is not null && mark.Success && mark.Groups["fence"].Value.StartsWith(fence, StringComparison.Ordinal) && mark.Groups["rest"].Value.Trim().Length == 0)
            {
                fence = null;
            }
            else if (fence is null && Heading().Match(line) is { Success: true } heading)
            {
                var level = heading.Groups["marks"].Value.Length;
                var title = Plain(heading.Groups["text"].Value);
                if (found.Count == 0 ? level != 1 || at != 0 : level == 1)
                    throw new InvalidOperationException($"{page.Name} does not begin with its title, or has a second one: '{line}'.");
                foreach (var section in found.Where(s => s.OwnEnd < 0))
                    section.OwnEnd = at;
                while (open.Count > 0 && open[^1].Level >= level)
                {
                    open[^1].End = at;
                    open.RemoveAt(open.Count - 1);
                }
                var anchor = "";
                if (level > 1)
                {
                    anchor = DocsAnchor.Of(title);
                    for (var n = 2; !anchors.Add(anchor); n++)
                        anchor = $"{DocsAnchor.Of(title)}-{n}";
                }
                var made = new Section(index, level, at, anchor, title, [.. open.Where(s => s.Level > 1).Select(s => s.Heading), title]);
                found.Add(made);
                if (level > 1)
                    open.Add(made);
            }
            at = next;
        }
        if (found.Count == 0)
            throw new InvalidOperationException($"{page.Name} has no title.");
        foreach (var section in found.Where(s => s.OwnEnd < 0))
            section.OwnEnd = text.Length;
        // The page itself lies over no section: it ends where its own text does, and its outline begins.
        foreach (var section in found.Where(s => s.End < 0))
            section.End = section.Level == 1 ? section.OwnEnd : text.Length;
        return found;
    }

    // A heading as a reader says it: without the marks Markdown needs to write it.
    private static string Plain(string heading) => Escape().Replace(heading.Replace("`", ""), "$1").Trim();

    private sealed class Page(string name, int group, string text)
    {
        public string Name { get; } = name;
        public int Group { get; } = group;
        public string Text { get; } = text;
        public string Title { get; set; } = "";
    }

    private sealed class Section(int page, int level, int start, string anchor, string heading, string[] path)
    {
        public int Page { get; } = page;
        public int Level { get; } = level;
        public int Start { get; } = start;
        public string Anchor { get; } = anchor;
        public string Heading { get; } = heading;
        public string[] Path { get; } = path;
        public int OwnEnd { get; set; } = -1;
        public int End { get; set; } = -1;
    }

    [GeneratedRegex(@"\]\((?<path>[^)\s]+)\)")]
    private static partial Regex ListedFile();

    [GeneratedRegex(@"\]\([^)\s]*\)")]
    private static partial Regex LinkTarget();

    [GeneratedRegex(@"^(?<marks>#{1,6}) (?<text>.+)$")]
    private static partial Regex Heading();

    [GeneratedRegex(@"^(?<fence>`{3,})(?<rest>.*)$")]
    private static partial Regex FenceMark();

    [GeneratedRegex(@"(?m)^(?<fence>`{3,}).*\n((.|\n)*?\n)?\k<fence>`*$")]
    private static partial Regex Fenced();

    [GeneratedRegex(@"(?<ticks>`+)(?<code>[^`\n]+?)\k<ticks>")]
    private static partial Regex InlineCode();

    [GeneratedRegex(@"\\([^A-Za-z0-9\s])")]
    private static partial Regex Escape();
}
