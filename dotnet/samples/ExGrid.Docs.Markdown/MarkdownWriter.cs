using System.Text;
using System.Text.RegularExpressions;
using AngleSharp.Dom;

namespace ExGrid.Docs.Markdown;

/// <summary>
/// Writes a drawn page's HTML as Markdown (ADR-0110). It knows HTML and one convention of the site:
/// an element of class <c>docs-screen-only</c> is left out, as what only a screen can use. It refuses
/// what it cannot say: an element it has no words for, and a control, which a reader of text cannot
/// press. A page that draws one is to draw it otherwise while <see cref="PageAsText"/> cascades, or to
/// mark it; the text is never written with a hole where it stood (principle 1).
/// </summary>
/// <param name="address">Gives the address a link or a picture carries in the text, from the address
/// the page wrote; it throws for one that leads nowhere.</param>
internal sealed partial class MarkdownWriter(Func<string, string> address)
{
    /// <summary>The class of what only a screen can use.</summary>
    public const string ScreenOnly = "docs-screen-only";

    // A hard line break inside a run of text, until the run is placed: two spaces and a newline in a
    // paragraph, <br> in a table's cell. Collapsed text never holds a newline of its own.
    private const char Break = '\n';

    private static readonly HashSet<string> InlineTags = new(StringComparer.OrdinalIgnoreCase)
    {
        "a", "abbr", "b", "br", "cite", "code", "em", "i", "img", "kbd", "mark", "small", "strong", "sub", "sup", "u", "var",
    };

    // Containers with no meaning of their own in text: their contents are written where they stand.
    private static readonly HashSet<string> GroupTags = new(StringComparer.OrdinalIgnoreCase)
    {
        "article", "aside", "body", "div", "figcaption", "figure", "footer", "header", "main", "nav", "section", "span", "summary",
    };

    // What a page may hold that has no text: drawings, and rules for a screen.
    private static readonly HashSet<string> SilentTags = new(StringComparer.OrdinalIgnoreCase) { "svg", "style" };

    private static readonly HashSet<string> ControlTags = new(StringComparer.OrdinalIgnoreCase)
    {
        "button", "fieldset", "form", "input", "label", "legend", "meter", "option", "progress", "select", "textarea",
    };

    /// <summary>The contents of <paramref name="root"/> as Markdown, blocks apart by one empty line.</summary>
    public string Write(INode root)
    {
        var blocks = new List<string>();
        Flow(root.ChildNodes, blocks);
        return string.Join("\n\n", blocks);
    }

    /// <summary>A run of inline HTML as one line of Markdown: a summary, a heading's words.</summary>
    public string WriteLine(INode root)
    {
        var run = new StringBuilder();
        foreach (var node in root.ChildNodes)
            Inline(node, run, links: true);
        return Placed(run, "  \n");
    }

    // Text and inline elements gather into paragraphs; a block ends the paragraph before it.
    private void Flow(INodeList nodes, List<string> blocks)
    {
        var run = new StringBuilder();
        foreach (var node in nodes)
        {
            if (node is IComment)
                continue;
            if (node is IText || (node is IElement element && IsInline(element)))
            {
                Inline(node, run, links: true);
                continue;
            }
            Paragraph(run, blocks);
            Block((IElement)node, blocks);
        }
        Paragraph(run, blocks);
    }

    private static void Paragraph(StringBuilder run, List<string> blocks)
    {
        var text = Placed(run, "  \n");
        run.Clear();
        if (text.Length > 0)
            blocks.Add(LineStart().IsMatch(text) ? "\\" + text : text);
    }

    // A run with its outer spaces gone and its breaks written as the place it stands in writes them.
    private static string Placed(StringBuilder run, string lineBreak)
    {
        var text = SpacesAroundBreak().Replace(run.ToString(), Break.ToString()).Trim(' ', Break);
        return text.Replace(Break.ToString(), lineBreak, StringComparison.Ordinal);
    }

    private bool IsInline(IElement element)
    {
        if (Skipped(element))
            return true;
        if (InlineTags.Contains(element.LocalName))
            return true;
        // A span is a group: inline while everything in it is.
        return element.LocalName == "span" && element.Children.All(IsInline);
    }

    private static bool Skipped(IElement element) =>
        SilentTags.Contains(element.LocalName) || element.ClassList.Contains(ScreenOnly);

    private void Block(IElement element, List<string> blocks)
    {
        if (Skipped(element))
            return;
        var tag = element.LocalName;
        switch (tag)
        {
            case "h1" or "h2" or "h3" or "h4" or "h5" or "h6":
                var heading = new StringBuilder();
                foreach (var node in element.ChildNodes)
                    Inline(node, heading, links: false);
                var title = Placed(heading, " ");
                if (title.Length == 0)
                    throw Refused(element, "a heading with no words");
                blocks.Add($"{new string('#', tag[1] - '0')} {title}");
                return;
            case "p":
                Flow(element.ChildNodes, blocks);
                return;
            case "ul" or "ol":
                blocks.Add(List(element));
                return;
            case "pre":
                blocks.Add(Fenced(element));
                return;
            case "table":
                blocks.Add(Table(element));
                return;
            case "hr":
                blocks.Add("---");
                return;
            case "blockquote":
                var quoted = new List<string>();
                Flow(element.ChildNodes, quoted);
                blocks.Add(string.Join("\n>\n", quoted.Select(b => "> " + b.Replace("\n", "\n> ", StringComparison.Ordinal))));
                return;
            case "details":
                // What it holds is said whole: a reader of text has nothing to open.
                var summary = element.Children.FirstOrDefault(c => c.LocalName == "summary");
                if (summary is not null && WriteLine(summary) is { Length: > 0 } said)
                    blocks.Add($"**{said}**");
                var rest = element.Owner!.CreateElement("div");
                foreach (var child in element.ChildNodes.Where(n => n != summary))
                    rest.AppendChild(child.Clone());
                Flow(rest.ChildNodes, blocks);
                return;
        }
        if (GroupTags.Contains(tag))
        {
            Flow(element.ChildNodes, blocks);
            return;
        }
        if (ControlTags.Contains(tag))
            throw Refused(element, "a control, which a reader of text cannot use");
        throw Refused(element, "an element the page's text has no words for");
    }

    private string List(IElement list)
    {
        var ordered = list.LocalName == "ol";
        var items = new List<string>();
        var number = 0;
        foreach (var child in list.Children)
        {
            if (child.LocalName != "li")
                throw Refused(child, "a list's child that is not an item");
            var blocks = new List<string>();
            Flow(child.ChildNodes, blocks);
            if (blocks.Count == 0)
                continue;
            var marker = ordered ? $"{++number}. " : "- ";
            var indent = new string(' ', marker.Length);
            items.Add(marker + string.Join("\n\n", blocks).Replace("\n", "\n" + indent, StringComparison.Ordinal).Replace("\n" + indent + "\n", "\n\n", StringComparison.Ordinal));
        }
        // Items of one line each stand close; one that holds a second block sets them all apart.
        return string.Join(items.Any(i => i.Contains("\n\n", StringComparison.Ordinal)) ? "\n\n" : "\n", items);
    }

    private static string Fenced(IElement pre)
    {
        var code = pre.Children.FirstOrDefault(c => c.LocalName == "code");
        var language = (code ?? pre).ClassList.FirstOrDefault(c => c.StartsWith("language-", StringComparison.Ordinal))?["language-".Length..] ?? "";
        var text = pre.TextContent.Replace("\r\n", "\n", StringComparison.Ordinal).Trim('\n');
        var fence = new string('`', Math.Max(3, LongestRun(text, '`') + 1));
        return $"{fence}{language}\n{text}\n{fence}";
    }

    private string Table(IElement table)
    {
        var rows = table.QuerySelectorAll("tr").Where(r => r.Closest("table") == table).ToList();
        if (rows.Count == 0)
            throw Refused(table, "a table with no rows");
        var cells = rows.Select(r => r.Children.SelectMany(Cell).ToList()).ToList();
        var width = cells.Max(r => r.Count);
        var headed = rows[0].Children.All(c => c.LocalName == "th");
        var lines = new List<string>();
        if (!headed)
            lines.Add(Row(Enumerable.Repeat("", width), width));
        for (var i = 0; i < cells.Count; i++)
        {
            lines.Add(Row(cells[i], width));
            if (i == 0 && headed)
                lines.Add(Row(Enumerable.Repeat("---", width), width));
        }
        if (!headed)
            lines.Insert(1, Row(Enumerable.Repeat("---", width), width));
        return string.Join("\n", lines);
    }

    private static string Row(IEnumerable<string> cells, int width)
    {
        var row = cells.ToList();
        while (row.Count < width)
            row.Add("");
        return "| " + string.Join(" | ", row) + " |";
    }

    // A cell's contents on one line; a cell that spans columns is followed by empty ones.
    private IEnumerable<string> Cell(IElement cell)
    {
        if (cell.LocalName is not ("td" or "th"))
            throw Refused(cell, "a row's child that is not a cell");
        var blocks = new List<string>();
        Flow(cell.ChildNodes, blocks);
        if (blocks.Any(b => b.StartsWith("```", StringComparison.Ordinal) || b.StartsWith("| ", StringComparison.Ordinal)))
            throw Refused(cell, "a cell that holds a code block or a table, which a Markdown table's cell cannot");
        var text = string.Join("<br><br>", blocks)
            .Replace("  \n", "<br>", StringComparison.Ordinal)
            .Replace("\n", "<br>", StringComparison.Ordinal)
            .Replace("|", "\\|", StringComparison.Ordinal);
        yield return text;
        var span = int.TryParse(cell.GetAttribute("colspan"), out var n) ? n : 1;
        for (var i = 1; i < span; i++)
            yield return "";
    }

    private void Inline(INode node, StringBuilder run, bool links)
    {
        switch (node)
        {
            case IComment:
                return;
            case IText text:
                AppendText(run, text.Data);
                return;
            case IElement element:
                InlineElement(element, run, links);
                return;
            default:
                throw new InvalidOperationException($"A {node.NodeType} node has no place in a page's text.");
        }
    }

    private void InlineElement(IElement element, StringBuilder run, bool links)
    {
        if (Skipped(element))
            return;
        switch (element.LocalName)
        {
            case "br":
                run.Append(Break);
                return;
            case "code":
                AppendCode(run, element.TextContent);
                return;
            case "strong" or "b":
                Wrapped(element, run, "**", links);
                return;
            case "em" or "i" or "cite" or "var":
                Wrapped(element, run, "*", links);
                return;
            case "img":
                var source = element.GetAttribute("src");
                if (string.IsNullOrEmpty(source))
                    throw Refused(element, "a picture with no address");
                run.Append($"![{Escaped(element.GetAttribute("alt") ?? "")}]({address(source)})");
                return;
            case "a":
                var inner = new StringBuilder();
                foreach (var child in element.ChildNodes)
                    Inline(child, inner, links: false);
                var words = Placed(inner, " ");
                if (words.Length == 0)
                    return;
                var href = element.GetAttribute("href");
                // Two links side by side, as a row of buttons is, are two things: a space keeps them apart.
                if (element.PreviousSibling is IElement { LocalName: "a" })
                    AppendSpace(run);
                AppendSpaced(run, inner, links && !string.IsNullOrEmpty(href) ? $"[{words}]({address(href)})" : words);
                return;
            case "sup":
                Wrapped(element, run, "", links, before: "^");
                return;
        }
        if (InlineTags.Contains(element.LocalName) || GroupTags.Contains(element.LocalName))
        {
            foreach (var child in element.ChildNodes)
                Inline(child, run, links);
            return;
        }
        if (ControlTags.Contains(element.LocalName))
            throw Refused(element, "a control, which a reader of text cannot use");
        throw Refused(element, "an element the page's text has no words for");
    }

    // Emphasis hugs its words: the spaces inside its ends move outside, and nothing is written for none.
    private void Wrapped(IElement element, StringBuilder run, string mark, bool links, string before = "")
    {
        var inner = new StringBuilder();
        foreach (var child in element.ChildNodes)
            Inline(child, inner, links);
        var words = Placed(inner, " ");
        if (words.Length == 0)
            return;
        AppendSpaced(run, inner, $"{before}{mark}{words}{mark}");
    }

    // Places words taken from a run of their own, keeping the space the run began or ended with.
    private static void AppendSpaced(StringBuilder run, StringBuilder taken, string words)
    {
        if (taken.Length > 0 && taken[0] == ' ')
            AppendSpace(run);
        run.Append(words);
        if (taken.Length > 0 && taken[^1] == ' ')
            run.Append(' ');
    }

    private static void AppendSpace(StringBuilder run)
    {
        if (run.Length > 0 && run[^1] is not (' ' or Break))
            run.Append(' ');
    }

    private static void AppendText(StringBuilder run, string data)
    {
        var text = Whitespace().Replace(data, " ");
        if (text.Length == 0)
            return;
        if (text[0] == ' ')
        {
            if (run.Length == 0 || run[^1] is not (' ' or Break))
                run.Append(' ');
            text = text[1..];
        }
        run.Append(Escaped(text));
    }

    private static void AppendCode(StringBuilder run, string code)
    {
        var text = Whitespace().Replace(code, " ");
        if (text.Trim().Length == 0)
            return;
        var fence = new string('`', LongestRun(text, '`') + 1);
        var pad = text.StartsWith('`') || text.EndsWith('`') ? " " : "";
        run.Append(fence).Append(pad).Append(text).Append(pad).Append(fence);
    }

    private static int LongestRun(string text, char c)
    {
        int longest = 0, current = 0;
        foreach (var ch in text)
        {
            current = ch == c ? current + 1 : 0;
            longest = Math.Max(longest, current);
        }
        return longest;
    }

    /// <summary>Text with the characters Markdown would read as marks written as themselves.</summary>
    public static string Escaped(string text)
    {
        var escaped = new StringBuilder(text.Length + 8);
        for (var i = 0; i < text.Length; i++)
        {
            var c = text[i];
            var mark = c switch
            {
                '\\' or '`' or '*' or '[' or ']' or '<' => true,
                // An underscore inside a word is a letter of it; at a word's edge it would open emphasis.
                '_' => !(i > 0 && char.IsLetterOrDigit(text[i - 1]) && i + 1 < text.Length && char.IsLetterOrDigit(text[i + 1])),
                '&' => Entity().IsMatch(text.AsSpan(i)),
                '~' => i + 1 < text.Length && text[i + 1] == '~',
                _ => false,
            };
            if (mark)
                escaped.Append('\\');
            escaped.Append(c);
        }
        return escaped.ToString();
    }

    private static InvalidOperationException Refused(IElement element, string why)
    {
        var shown = element.OuterHtml;
        return new InvalidOperationException(
            $"The page cannot be written as text: <{element.LocalName}{(element.ClassName is { Length: > 0 } c ? $" class=\"{c}\"" : "")}> is {why}. " +
            $"Draw it otherwise while PageAsText cascades, or give it the class {ScreenOnly} if only a screen can use it. It is: {(shown.Length > 300 ? shown[..300] + "…" : shown)}");
    }

    [GeneratedRegex(@"\s+")]
    private static partial Regex Whitespace();

    [GeneratedRegex(@" *\n *")]
    private static partial Regex SpacesAroundBreak();

    // What would make a paragraph's first line a heading, a list's item, a quotation or a rule.
    [GeneratedRegex(@"^(#{1,6}( |$)|[-+] |\d+[.)] |>|(-{3,}|={3,}|_{3,})$)")]
    private static partial Regex LineStart();

    [GeneratedRegex(@"^&(#\d+|#[xX][0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]*);")]
    private static partial Regex Entity();
}
