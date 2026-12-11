using System.Text.Json;
using Xunit;

namespace ExGrid.Mcp.Tests;

/// <summary>
/// The shared calls of <c>tests/cases/mcp/calls.json</c> (ADR-0540 section 5), which Vitest runs against
/// <c>@ex-grid/mcp</c> as well: each is a tool, the arguments a client sent, and the answer, character for
/// character. Both read the documentation of <c>bundle/bundle.json</c> beside it.
/// </summary>
public class CallsTests
{
    private static readonly JsonElement File = Cases.Json("calls.json");

    /// <summary>The cases' names, in the file's order.</summary>
    public static TheoryData<string> Names() => [.. File.GetProperty("cases").EnumerateArray().Select(one => one.GetProperty("name").GetString()!)];

    [Fact]  // ADR-0540: the file is the one this runner reads, and holds cases
    public void The_file_is_the_calls_of_an_MCP_server()
    {
        Assert.Equal("mcpCalls", File.GetProperty("kind").GetString());
        Assert.NotEmpty(Names());
        Assert.Distinct(Names().Select(row => row.Data));
    }

    [Theory]  // ADR-0540: a call answers what the case says, character for character, as the other server does
    [MemberData(nameof(Names))]
    public void A_call_answers_what_its_case_says(string name)
    {
        var one = File.GetProperty("cases").EnumerateArray().Single(candidate => candidate.GetProperty("name").GetString() == name);
        JsonElement? arguments = one.TryGetProperty("arguments", out var sent) ? sent : null;

        var answer = Tools.Call(Cases.Docs, one.GetProperty("tool").GetString()!, arguments);

        Assert.Equal(one.GetProperty("text").GetString(), answer.Text);
        Assert.Equal(one.GetProperty("refused").GetBoolean(), answer.Refused);
        // Every answer ends its last line, and is nothing a client would have to trim.
        Assert.EndsWith("\n", answer.Text, StringComparison.Ordinal);
    }

    [Fact]  // ADR-0540: a whole number written with a fraction of nothing is the whole number, as the other server's language reads it
    public void A_limit_written_as_2_point_0_is_2()
    {
        using var two = JsonDocument.Parse("""{"query":"column","limit":2}""");
        using var written = JsonDocument.Parse("""{"query":"column","limit":2.0}""");
        using var power = JsonDocument.Parse("""{"query":"column","limit":2e0}""");

        var expected = Tools.Call(Cases.Docs, "search_docs", two.RootElement);

        Assert.False(expected.Refused);
        Assert.Equal(expected, Tools.Call(Cases.Docs, "search_docs", written.RootElement));
        Assert.Equal(expected, Tools.Call(Cases.Docs, "search_docs", power.RootElement));
    }

    [Fact]  // ADR-0540: an argument written twice is read as its last, as the other server's language reads an object
    public void An_argument_written_twice_is_its_last()
    {
        using var twice = JsonDocument.Parse("""{"page":"index","page":"exgrid/clipboard"}""");
        using var once = JsonDocument.Parse("""{"page":"exgrid/clipboard"}""");

        Assert.Equal(Tools.Call(Cases.Docs, "read_page", once.RootElement), Tools.Call(Cases.Docs, "read_page", twice.RootElement));
    }

    [Fact]  // ADR-0540: a call for a tool the server does not have is the protocol's to refuse, not an answer
    public void A_tool_the_server_does_not_have_is_no_answer()
    {
        Assert.False(Tools.Has("write_page"));
        Assert.Throws<ArgumentException>(() => Tools.Call(Cases.Docs, "write_page", (JsonElement?)null));
    }

    [Fact]  // ADR-0540: a file that is not a bundle of the format this server reads is refused whole
    public void Documentation_of_another_format_is_refused()
    {
        var error = Assert.Throws<InvalidDataException>(() => new Docs("""{"format":2,"asOf":"x"}"""u8));

        Assert.Contains("a format this server does not read: 2, where it reads 1", error.Message, StringComparison.Ordinal);
    }

    [Theory]  // ADR-0540: the terms of a query are split as the index's were: runs of ASCII letters and digits, and a name's words
    [InlineData("CopyAnswer", "copyanswer copy answer")]
    [InlineData("utf8Text", "utf8text utf text")]
    [InlineData("XMLParser2", "xmlparser2 xml parser")]
    [InlineData("paste-shape, PASTE", "paste shape paste")]
    [InlineData("a I x", "")]
    [InlineData("Größe 日本語 width", "gr width")]
    public void A_query_is_split_into_terms(string query, string terms)
    {
        Assert.Equal(terms, string.Join(' ', Docs.Terms(query)));
    }
}
