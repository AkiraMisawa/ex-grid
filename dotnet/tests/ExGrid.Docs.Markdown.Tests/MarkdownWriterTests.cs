using AngleSharp.Html.Parser;
using Xunit;

namespace ExGrid.Docs.Markdown.Tests;

/// <summary>
/// How a drawn page's HTML is written as Markdown (ADR-0110), and what is refused: the text of a page
/// says what the page says, or the page is not written.
/// </summary>
public class MarkdownWriterTests
{
    private static string Write(string html, Func<string, string>? address = null)
    {
        var body = new HtmlParser().ParseDocument("<!DOCTYPE html><html><body>" + html + "</body></html>").Body!;
        return new MarkdownWriter(address ?? (href => "https://site.example/" + href)).Write(body);
    }

    [Fact]  // ADR-0110: prose keeps its emphasis, its code and its keys' names
    public void A_paragraph_keeps_its_emphasis_and_code()
    {
        var text = Write("<p>Press <kbd>Ctrl</kbd>+<kbd>C</kbd>, then <em>Copy with headers</em>: a <strong>refusal</strong> names <code>OnRefused</code>.</p>");

        Assert.Equal("Press Ctrl+C, then *Copy with headers*: a **refusal** names `OnRefused`.", text);
    }

    [Fact]  // ADR-0110: source line breaks are spaces, and blocks stand apart
    public void Whitespace_collapses_and_blocks_stand_apart()
    {
        var text = Write("<p>\n   One\n   line.\n</p>\n<p>Another.</p>");

        Assert.Equal("One line.\n\nAnother.", text);
    }

    [Fact]  // ADR-0110: a character Markdown would read as a mark is written as itself
    public void Marks_in_prose_are_escaped()
    {
        var text = Write("<p>2 * 3 [sic] &lt;T&gt; a_b _c_ `x` &amp;amp; 1 ~~ 2</p>");

        Assert.Equal(@"2 \* 3 \[sic\] \<T> a_b \_c\_ \`x\` \&amp; 1 \~~ 2", text);
    }

    [Fact]  // ADR-0110: a paragraph that begins as a heading or an item would is still a paragraph
    public void A_paragraph_never_becomes_a_heading_or_an_item()
    {
        Assert.Equal(@"\#### is what a value too wide shows.", Write("<p>#### is what a value too wide shows.</p>"));
        Assert.Equal(@"\- 5 is a number.", Write("<p>- 5 is a number.</p>"));
        Assert.Equal(@"\1. is not a list.", Write("<p>1. is not a list.</p>"));
    }

    [Fact]  // ADR-0110: code is verbatim, fenced by more backticks than it holds
    public void Code_is_verbatim()
    {
        Assert.Equal("`a * b_c [d]`", Write("<p><code>a * b_c [d]</code></p>"));
        Assert.Equal("`` a `tick` ``", Write("<p><code>a `tick`</code></p>"));
    }

    [Fact]  // ADR-0110: a code block keeps its lines and its language
    public void A_code_block_is_fenced_with_its_language()
    {
        var text = Write("<pre class=\"docs-code\"><code class=\"language-razor\">&lt;ExGrid Source=\"_source\" /&gt;\n\n@code { }\n</code></pre>");

        Assert.Equal("```razor\n<ExGrid Source=\"_source\" />\n\n@code { }\n```", text);
    }

    [Fact]  // ADR-0110: a code block that holds a fence is fenced by a longer one
    public void A_code_block_that_holds_a_fence_takes_a_longer_one()
    {
        var text = Write("<pre><code>```\ninner\n```</code></pre>");

        Assert.Equal("````\n```\ninner\n```\n````", text);
    }

    [Fact]  // ADR-0110: a link carries the whole address the site gives it
    public void A_link_carries_the_address_it_is_given()
    {
        var text = Write("<p>See <a href=\"exgrid/clipboard#paste\">Clipboard</a>.</p>", href => "https://site.example/" + href.Replace("#", ".md#"));

        Assert.Equal("See [Clipboard](https://site.example/exgrid/clipboard.md#paste).", text);
    }

    [Fact]  // ADR-0110: a link to nowhere fails the page rather than being written
    public void A_link_the_site_refuses_fails_the_page()
    {
        var refused = Assert.Throws<InvalidOperationException>(() =>
            Write("<p><a href=\"nowhere\">There</a></p>", _ => throw new InvalidOperationException("no page")));

        Assert.Equal("no page", refused.Message);
    }

    [Fact]  // ADR-0110: two links side by side stay two
    public void Links_side_by_side_are_kept_apart()
    {
        var text = Write("<div><a href=\"a\">One</a><a href=\"b\">Two</a></div>");

        Assert.Equal("[One](https://site.example/a) [Two](https://site.example/b)", text);
    }

    [Fact]  // ADR-0110: a heading is its words, without the anchor's link
    public void A_heading_is_its_words()
    {
        var text = Write("<section><h2 class=\"x\"><a href=\"page#copy\">Copy</a></h2><h3><code>GridSource</code></h3></section>");

        Assert.Equal("## Copy\n\n### `GridSource`", text);
    }

    [Fact]  // ADR-0110: a list keeps its items, and an item its own blocks
    public void A_list_keeps_its_items_and_what_they_hold()
    {
        var text = Write("<ul><li><strong>One.</strong> First.</li><li>Two<ul><li>Inner</li></ul></li></ul><ol><li>A</li><li>B</li></ol>");

        Assert.Equal("- **One.** First.\n\n- Two\n\n  - Inner\n\n1. A\n2. B", text);
    }

    [Fact]  // ADR-0110: a table is a table, a cell's lines and bars kept inside the cell
    public void A_table_keeps_its_cells()
    {
        var text = Write("""
            <div class="mud-table"><table>
              <thead><tr><th>Name</th><th>Type</th><th>Description</th></tr></thead>
              <tbody>
                <tr><td><code>A | B</code></td><td>x</td><td><div>First.</div><div>Second.</div></td></tr>
                <tr><td colspan="2">Wide</td><td>Line<br>break</td></tr>
              </tbody>
            </table></div>
            """);

        Assert.Equal(
            "| Name | Type | Description |\n" +
            "| --- | --- | --- |\n" +
            "| `A \\| B` | x | First.<br><br>Second. |\n" +
            "| Wide |  | Line<br>break |",
            text);
    }

    [Fact]  // ADR-0110: a table with no heading row still reads as one
    public void A_table_without_headings_gets_an_empty_heading_row()
    {
        var text = Write("<table><tr><td>a</td><td>b</td></tr></table>");

        Assert.Equal("|  |  |\n| --- | --- |\n| a | b |", text);
    }

    [Fact]  // ADR-0110: what a press would open is said whole
    public void Details_are_written_open()
    {
        var text = Write("<details><summary>Not the contract (2)</summary><p>Hidden members.</p></details>");

        Assert.Equal("**Not the contract (2)**\n\nHidden members.", text);
    }

    [Fact]  // ADR-0110: a picture carries its description and the address the site gives it
    public void A_picture_keeps_its_description()
    {
        var text = Write("<figure><img src=\"figures/grid.png\" alt=\"The grid's parts\"><figcaption>Drawn from the grid.</figcaption></figure>");

        Assert.Equal("![The grid's parts](https://site.example/figures/grid.png)\n\nDrawn from the grid.", text);
    }

    [Fact]  // ADR-0110: what only a screen can use is left out, with everything in it
    public void What_only_a_screen_can_use_is_left_out()
    {
        var text = Write("<p>Read.</p><nav class=\"docs-prev-next docs-screen-only\"><button>Next</button></nav><p>On <span class=\"docs-screen-only\">screen</span>paper.</p>");

        Assert.Equal("Read.\n\nOn paper.", text);
    }

    [Fact]  // ADR-0110: icons and style rules have no words, and take none
    public void Drawings_and_style_rules_are_silent()
    {
        var text = Write("<p><svg viewBox=\"0 0 1 1\"><path d=\"M0 0\"/></svg> Source of this page</p><style>.x { color: red; }</style>");

        Assert.Equal("Source of this page", text);
    }

    [Theory]  // ADR-0110, principle 1: a control cannot be said, so the page is refused, never written without it
    [InlineData("<div><button type=\"button\">Show code</button></div>")]
    [InlineData("<p>Filter <input type=\"text\" /></p>")]
    [InlineData("<select><option>A</option></select>")]
    [InlineData("<textarea></textarea>")]
    public void A_control_refuses_the_page(string html)
    {
        var refused = Assert.Throws<InvalidOperationException>(() => Write(html));

        Assert.Contains("a control, which a reader of text cannot use", refused.Message);
        Assert.Contains(MarkdownWriter.ScreenOnly, refused.Message);
    }

    [Fact]  // ADR-0110, principle 1: an element with no words for it refuses the page and is named
    public void An_unknown_element_refuses_the_page()
    {
        var refused = Assert.Throws<InvalidOperationException>(() => Write("<div><text>By product</text></div>"));

        Assert.Contains("<text> is an element the page's text has no words for", refused.Message);
    }
}
