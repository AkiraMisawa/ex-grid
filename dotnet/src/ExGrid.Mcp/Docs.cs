using System.Globalization;
using System.Text;
using System.Text.Json;

namespace ExGrid.Mcp;

/// <summary>What a tool answers: its text, and whether the text refuses the call.</summary>
internal readonly record struct Answer(string Text, bool Refused);

/// <summary>
/// The documentation of one version, and the three answers a server gives from it (ADR-0540): every
/// page's text, where each section lies, and for every term the sections that hold it with a weight. The
/// bundle is written by the tool that writes the Docs Site as text. Nothing here knows the protocol.
/// <c>@ex-grid/mcp</c> gives the same answers from the same file, character for character, and
/// <c>tests/cases/mcp</c> holds both to them, so every sentence written here is written there too.
/// </summary>
internal sealed class Docs
{
    /// <summary>The format of the bundle this server reads. A file of another is refused whole.</summary>
    private const int Format = 1;

    private sealed record Page(string Name, string Title, int Group, bool Type, string Text);

    private sealed record Section(int Id, int Page, int Level, int Start, int OwnEnd, int End, string Anchor, IReadOnlyList<string> Path);

    private readonly string _site;
    private readonly int _bound;
    private readonly string _index;
    private readonly List<string> _groups;
    private readonly List<Page> _pages;
    private readonly Dictionary<string, int> _byName;
    private readonly List<Section> _sections;
    private readonly Dictionary<string, int[]> _terms;

    /// <summary>Reads a bundle. A file that is not a bundle of this format throws: it is a broken package.</summary>
    internal Docs(ReadOnlySpan<byte> bundle)
    {
        var reader = new Utf8JsonReader(bundle);
        using var document = JsonDocument.ParseValue(ref reader);
        var read = document.RootElement;
        if (Field(read, "format") is not { ValueKind: JsonValueKind.Number } format || !format.TryGetInt32(out var number) || number != Format)
            throw new InvalidDataException($"The documentation is in a format this server does not read: {Field(read, "format").GetRawText()}, where it reads {Whole(Format)}.");
        AsOf = TextOf(Field(read, "asOf"));
        _site = TextOf(Field(read, "site"));
        _bound = NumberOf(Field(read, "bound"));
        _index = TextOf(Field(read, "index"));
        _groups = [.. ListOf(Field(read, "groups")).Select(TextOf)];
        _pages = [.. ListOf(Field(read, "pages")).Select(page => new Page(
            TextOf(Field(page, "name")),
            TextOf(Field(page, "title")),
            NumberOf(Field(page, "group")),
            Field(page, "type").ValueKind == JsonValueKind.True,
            TextOf(Field(page, "text"))))];
        _byName = new Dictionary<string, int>(StringComparer.Ordinal);
        for (var at = 0; at < _pages.Count; at++)
            _byName.Add(_pages[at].Name, at);
        _sections = [.. ListOf(Field(read, "sections")).Select((entry, id) =>
        {
            var section = ListOf(entry).ToList();
            if (section.Count != 7)
                throw new InvalidDataException($"The documentation holds a section of {Whole(section.Count)} parts, where one has 7.");
            return new Section(id, NumberOf(section[0]), NumberOf(section[1]), NumberOf(section[2]), NumberOf(section[3]), NumberOf(section[4]),
                TextOf(section[5]), [.. ListOf(section[6]).Select(TextOf)]);
        })];
        var held = Field(read, "terms");
        if (held.ValueKind != JsonValueKind.Object)
            throw new InvalidDataException("The documentation holds no terms.");
        _terms = new Dictionary<string, int[]>(StringComparer.Ordinal);
        foreach (var term in held.EnumerateObject())
        {
            int[] sections = [.. ListOf(term.Value).Select(NumberOf)];
            if (sections.Length % 2 != 0)
                throw new InvalidDataException($"The documentation holds the term '{term.Name}' with a section that has no weight.");
            _terms.Add(term.Name, sections);
        }
    }

    /// <summary>What the documentation is of, as every answer says it: a version, or a branch at a commit.</summary>
    internal string AsOf { get; }

    /// <summary><c>list_pages</c>: the list of every page, or the pages of one group.</summary>
    internal Answer ListPages(string? product)
    {
        if (product is null)
        {
            return Answered($"{_index}\nA page's name for read_page is its address after {_site}, without \".md\": exgrid/clipboard. "
                + "The pages of the .NET types, which reference/api lists, are named the same way.\n");
        }
        if (Group(product, out var group) is { } refused)
            return refused;
        var lines = new List<string> { $"The documentation of {AsOf}.", "", $"## {_groups[group]}", "" };
        var types = 0;
        foreach (var page in _pages)
        {
            if (page.Group != group)
                continue;
            if (page.Type)
                types++;
            else
                lines.Add($"- {page.Name} | {page.Title}");
        }
        if (lines.Count == 4 && types == 0)
            lines.Add("No page of this group is written as text. list_pages without \"product\" says what the group holds.");
        if (types > 0)
        {
            lines.Add("");
            lines.Add($"{Whole(types)} pages of .NET types are in this group too. reference/api lists them, and search_docs finds one by its name.");
        }
        return Answered(string.Join('\n', lines) + "\n");
    }

    /// <summary><c>search_docs</c>: the sections that hold the query's terms, best first, and at most <paramref name="shown"/> of them.</summary>
    internal Answer SearchDocs(string query, string? product, int shown)
    {
        int? group = null;
        if (product is not null)
        {
            if (Group(product, out var named) is { } refused)
                return refused;
            group = named;
        }
        var asked = Terms(query).Distinct(StringComparer.Ordinal).ToList();
        if (asked.Count == 0)
            return Refusal($"\"{query}\" holds no word or number to search for.");
        // For each section, how many of the terms it holds and the sum of their weights there.
        var held = new Dictionary<int, (int Terms, long Sum)>();
        foreach (var term in asked)
        {
            if (!_terms.TryGetValue(term, out var sections))
                continue;
            for (var at = 0; at < sections.Length; at += 2)
            {
                var section = sections[at];
                if (group is not null && _pages[_sections[section].Page].Group != group)
                    continue;
                var so = held.GetValueOrDefault(section);
                held[section] = (so.Terms + 1, so.Sum + sections[at + 1]);
            }
        }
        var where = group is { } g ? $" in {_groups[g]}" : "";
        if (held.Count == 0)
            return Answered($"The documentation of {AsOf}.\nNo section matches \"{query}\"{where}. list_pages lists every page.\n");
        var best = held.OrderByDescending(found => found.Value.Terms).ThenByDescending(found => found.Value.Sum).ThenBy(found => found.Key).ToList();
        var lines = new List<string>
        {
            $"The documentation of {AsOf}.",
            $"{Whole(Math.Min(shown, best.Count))} of {Whole(best.Count)} sections match \"{query}\"{where}, best first.",
            "",
        };
        var place = 0;
        foreach (var (id, _) in best.Take(shown))
        {
            var section = _sections[id];
            var page = _pages[section.Page];
            var name = section.Anchor.Length == 0 ? page.Name : $"{page.Name}#{section.Anchor}";
            lines.Add($"{Whole(++place)}. {name} | {string.Join(" > ", section.Path.Prepend(page.Title))} | {Whole(section.End - section.Start)} characters");
        }
        lines.Add("");
        lines.Add("Read one with read_page: \"page\" is the name before #, and \"section\" the name after it.");
        return Answered(string.Join('\n', lines) + "\n");
    }

    /// <summary><c>read_page</c>: a page, or one section of it, whole; or its outline where it is over the bound.</summary>
    internal Answer ReadPage(string page, string? section)
    {
        var name = Trim(page);
        var anchor = section is null ? null : Trim(section);
        if (name.StartsWith(_site, StringComparison.Ordinal))
            name = name[_site.Length..];
        var hash = name.IndexOf('#', StringComparison.Ordinal);
        if (hash >= 0)
        {
            if (anchor is not null)
                return Refusal("Give the section once: after # in \"page\", or as \"section\".");
            anchor = name[(hash + 1)..];
            name = name[..hash];
        }
        if (name.StartsWith('/'))
            name = name[1..];
        if (name.EndsWith(".md", StringComparison.Ordinal))
            name = name[..^3];
        // Every page's name is written in small letters, so a name is matched whatever the case of its own.
        if (!_byName.TryGetValue(Lower(name), out var at))
            return Refusal($"No page is named \"{name}\". list_pages lists every page, and search_docs finds one by what it says.");
        var found = _pages[at];
        name = found.Name;
        var sections = _sections.Where(candidate => candidate.Page == at && candidate.Level > 1).ToList();
        if (anchor is null)
        {
            if (found.Text.Length <= _bound)
                return Answered(found.Text);
            if (sections.Count == 0)
                return Answered($"This page is {Whole(found.Text.Length)} characters, and it has no sections to read it by.\n\n{found.Text}");
            var lead = _sections.FirstOrDefault(candidate => candidate.Page == at && candidate.Level == 1)
                ?? throw new InvalidDataException($"Internal: the page {name} has no title.");
            return Answered($"{TrimEnd(found.Text[..lead.OwnEnd])}\n\n"
                + $"This page is {Whole(found.Text.Length)} characters, more than is answered at once. Its sections, each read with read_page and \"section\":\n\n"
                + Outline(sections, 2));
        }
        if (anchor.StartsWith('#'))
            anchor = anchor[1..];
        var wanted = sections.FirstOrDefault(candidate => string.Equals(candidate.Anchor, anchor, StringComparison.Ordinal));
        if (wanted is null)
        {
            return Refusal(sections.Count == 0
                ? $"The page {name} has no sections."
                : $"The page {name} has no section \"{anchor}\". Its sections: {string.Join(", ", sections.Select(candidate => candidate.Anchor))}.");
        }
        var from = $"From {name} ({found.Title}), the documentation of {AsOf}.\n\n";
        var size = wanted.End - wanted.Start;
        // A section runs to the next heading, so all but a page's last end with an empty line: left out.
        var whole = TrimEnd(found.Text[wanted.Start..wanted.End]) + "\n";
        if (size <= _bound)
            return Answered(from + whole);
        var under = sections.Where(candidate => candidate.Start > wanted.Start && candidate.Start < wanted.End).ToList();
        if (under.Count == 0)
            return Answered($"{from}This section is {Whole(size)} characters.\n\n{whole}");
        return Answered($"{from}{TrimEnd(found.Text[wanted.Start..wanted.OwnEnd])}\n\n"
            + $"This section is {Whole(size)} characters, more than is answered at once. The sections under it:\n\n"
            + Outline(under, wanted.Level + 1));
    }

    /// <summary>
    /// The terms of a query: each run of ASCII letters and digits in lower case, and, where the run is
    /// several words written as one (<c>CopyAnswer</c>, <c>utf8Text</c>), each of its words too. A term of
    /// one character is left out. The bundle's terms were split by this rule, which is the only one the
    /// server shares with it.
    /// </summary>
    internal static IReadOnlyList<string> Terms(string text)
    {
        var found = new List<string>();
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
                found.Add(Lower(run));
            var words = new List<string>();
            var from = 0;
            for (var j = 1; j <= run.Length; j++)
            {
                if (j < run.Length && !Breaks(run, j))
                    continue;
                words.Add(run[from..j]);
                from = j;
            }
            if (words.Count > 1)
                found.AddRange(words.Where(word => word.Length > 1).Select(Lower));
        }
        return found;
    }

    /// <summary>A refusal: its sentence, ended as every answer is.</summary>
    internal static Answer Refusal(string text) => new(text + "\n", Refused: true);

    private static Answer Answered(string text) => new(text, Refused: false);

    // The group a caller names, whatever the case of its ASCII letters; or the refusal that lists the groups.
    private Answer? Group(string product, out int group)
    {
        var wanted = Lower(Trim(product));
        group = _groups.FindIndex(candidate => string.Equals(Lower(candidate), wanted, StringComparison.Ordinal));
        return group >= 0 ? null : Refusal($"No group of pages is named \"{product}\". The groups are: {string.Join(", ", _groups)}.");
    }

    // A word ends in a run before a capital that follows a small letter or a digit, before a capital that
    // begins a word after capitals (the P of XMLParser), and between a letter and a digit.
    private static bool Breaks(string run, int at)
    {
        var before = run[at - 1];
        var here = run[at];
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

    // ASCII's capitals made small and nothing else touched, so that both servers compare alike whatever
    // either language's own rule for a letter outside ASCII is.
    private static string Lower(string text)
    {
        var made = new StringBuilder(text.Length);
        foreach (var c in text)
            made.Append(IsUpper(c) ? (char)(c + 32) : c);
        return made.ToString();
    }

    // Spaces and line ends taken from both ends, and from the end: those two characters and no other, for
    // the same reason as Lower.
    private static string Trim(string text)
    {
        var start = 0;
        while (start < text.Length && IsBlank(text[start]))
            start++;
        return TrimEnd(text[start..]);
    }

    private static string TrimEnd(string text)
    {
        var end = text.Length;
        while (end > 0 && IsBlank(text[end - 1]))
            end--;
        return text[..end];
    }

    private static bool IsBlank(char c) => c is ' ' or '\n';

    // A page's or a section's sections, one a line, each under the one it lies in.
    private static string Outline(IEnumerable<Section> sections, int top)
    {
        var lines = new StringBuilder();
        foreach (var section in sections)
        {
            if (section.Path.Count == 0)
                throw new InvalidDataException($"Internal: the section {section.Anchor} has no heading.");
            lines.Append(' ', 2 * (section.Level - top)).Append("- ").Append(section.Anchor).Append(" | ").Append(section.Path[^1])
                .Append(" | ").Append(Whole(section.End - section.Start)).Append(" characters\n");
        }
        return lines.ToString();
    }

    // A whole number as both servers write one: its digits, whatever the machine's culture.
    private static string Whole(int number) => number.ToString(CultureInfo.InvariantCulture);

    private static JsonElement Field(JsonElement value, string name)
    {
        if (value.ValueKind != JsonValueKind.Object || !value.TryGetProperty(name, out var field))
            throw new InvalidDataException($"The documentation holds no '{name}' where one is read.");
        return field;
    }

    private static string TextOf(JsonElement value) =>
        value.ValueKind == JsonValueKind.String && value.GetString() is { } text
            ? text
            : throw new InvalidDataException($"The documentation holds {value.GetRawText()} where text is read.");

    private static int NumberOf(JsonElement value) =>
        value.ValueKind == JsonValueKind.Number && value.TryGetInt32(out var number)
            ? number
            : throw new InvalidDataException($"The documentation holds {value.GetRawText()} where a whole number is read.");

    private static IEnumerable<JsonElement> ListOf(JsonElement value) =>
        value.ValueKind == JsonValueKind.Array
            ? value.EnumerateArray()
            : throw new InvalidDataException($"The documentation holds {value.GetRawText()} where a list is read.");
}
