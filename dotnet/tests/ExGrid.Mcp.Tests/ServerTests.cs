using System.IO.Pipelines;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using ModelContextProtocol.Server;
using Xunit;

namespace ExGrid.Mcp.Tests;

/// <summary>
/// The server as a client meets it (ADR-0540 sections 4 and 6), spoken to in JSON lines as a client of the
/// handshake before the current revision speaks: what it says it is, the tools it lists, which
/// <c>tests/cases/mcp/tools.json</c> holds both packages' servers to, and a call carried by the protocol.
/// The current revision is spoken to both packed servers by the packages' check.
/// </summary>
public sealed class ServerTests : IAsyncLifetime
{
    private readonly Pipe _toServer = new();
    private readonly Pipe _fromServer = new();
    private readonly CancellationTokenSource _stop = new();
    private McpServer? _server;
    private Task? _running;
    private StreamReader? _answers;
    private Stream? _requests;
    private int _id;

    /// <inheritdoc />
    public ValueTask InitializeAsync()
    {
        var options = DocsServer.OptionsOf(Cases.Docs, "1.2.3");
        _server = McpServer.Create(new StreamServerTransport(_toServer.Reader.AsStream(), _fromServer.Writer.AsStream(), DocsServer.Name), options);
        _running = _server.RunAsync(_stop.Token);
        _requests = _toServer.Writer.AsStream();
        _answers = new StreamReader(_fromServer.Reader.AsStream(), Encoding.UTF8);
        return ValueTask.CompletedTask;
    }

    /// <inheritdoc />
    public async ValueTask DisposeAsync()
    {
        await _stop.CancelAsync();
        try
        {
            await _running!;
        }
        catch (OperationCanceledException)
        {
            // The server was asked to stop, and stopping is how its run ends.
        }
        await _server!.DisposeAsync();
        _stop.Dispose();
    }

    [Fact]  // ADR-0540: the server says what it is, its version, and what its text is the documentation of
    public async Task It_says_what_it_is_and_what_its_text_is_of()
    {
        var result = await InitializeAsync("2025-06-18");

        Assert.Equal("2025-06-18", result["protocolVersion"]!.GetValue<string>());
        Assert.True(JsonNode.DeepEquals(
            new JsonObject { ["name"] = "exgrid-docs", ["title"] = "ExGrid documentation", ["version"] = "1.2.3" }, result["serverInfo"]),
            result["serverInfo"]!.ToJsonString());
        Assert.Equal(Cases.Json("tools.json").GetProperty("instructions").GetString(), result["instructions"]!.GetValue<string>());
        Assert.Equal(DocsServer.InstructionsOf(Cases.Docs), result["instructions"]!.GetValue<string>());
    }

    [Fact]  // ADR-0540: it lists the three tools as tools.json writes them, which @ex-grid/mcp is held to as well
    public async Task It_lists_the_tools_as_the_shared_file_writes_them()
    {
        await InitializeAsync("2025-06-18");
        var expected = Cases.Json("tools.json");
        Assert.Equal("mcpTools", expected.GetProperty("kind").GetString());

        var result = await AskAsync("tools/list", new JsonObject());

        var want = JsonNode.Parse(expected.GetProperty("tools").GetRawText());
        Assert.True(JsonNode.DeepEquals(want, result["result"]!["tools"]), result["result"]!["tools"]!.ToJsonString());
    }

    [Fact]  // ADR-0540: there are no resources and no prompts
    public async Task It_has_no_resources_and_no_prompts()
    {
        var capabilities = (await InitializeAsync("2025-06-18"))["capabilities"]!.AsObject();

        Assert.True(capabilities.ContainsKey("tools"));
        Assert.False(capabilities.ContainsKey("resources"));
        Assert.False(capabilities.ContainsKey("prompts"));
    }

    [Fact]  // ADR-0540: a call is answered as text, and a refusal as text that says it is an error
    public async Task A_call_is_answered_as_text_and_a_refusal_says_it_is_an_error()
    {
        await InitializeAsync("2025-06-18");

        var read = (await AskAsync("tools/call", new JsonObject { ["name"] = "read_page", ["arguments"] = new JsonObject { ["page"] = "index" } }))["result"]!;
        var refused = (await AskAsync("tools/call", new JsonObject { ["name"] = "read_page", ["arguments"] = new JsonObject { ["page"] = "no/such" } }))["result"]!;
        var bare = (await AskAsync("tools/call", new JsonObject { ["name"] = "list_pages" }))["result"]!;

        Assert.False(read["isError"]!.GetValue<bool>());
        Assert.True(JsonNode.DeepEquals(new JsonArray(new JsonObject { ["type"] = "text", ["text"] = Cases.Text("site/index.md") }), read["content"]), read["content"]!.ToJsonString());
        Assert.True(refused["isError"]!.GetValue<bool>());
        Assert.Equal("No page is named \"no/such\". list_pages lists every page, and search_docs finds one by what it says.\n", refused["content"]![0]!["text"]!.GetValue<string>());
        Assert.StartsWith("# ExGrid\n", bare["content"]![0]!["text"]!.GetValue<string>(), StringComparison.Ordinal);
    }

    [Fact]  // ADR-0540: a tool the server does not have is refused by the protocol, in the words the other server's SDK uses
    public async Task A_tool_it_does_not_have_is_the_protocols_error()
    {
        await InitializeAsync("2025-06-18");

        var answer = await AskAsync("tools/call", new JsonObject { ["name"] = "write_page", ["arguments"] = new JsonObject() });

        Assert.Equal(-32602, answer["error"]!["code"]!.GetValue<int>());
        Assert.Equal("Tool write_page not found", answer["error"]!["message"]!.GetValue<string>());
    }

    [Fact]  // ADR-0540: the same call is answered the same way whatever was asked before it
    public async Task An_answer_does_not_depend_on_what_was_asked_before()
    {
        await InitializeAsync("2025-06-18");
        JsonObject Search() => new() { ["name"] = "search_docs", ["arguments"] = new JsonObject { ["query"] = "paste" } };

        var first = (await AskAsync("tools/call", Search()))["result"];
        await AskAsync("tools/call", new JsonObject { ["name"] = "read_page", ["arguments"] = new JsonObject { ["page"] = "exgrid/columns" } });
        await AskAsync("tools/call", new JsonObject { ["name"] = "search_docs", ["arguments"] = new JsonObject { ["query"] = "width", ["limit"] = 1 } });
        var again = (await AskAsync("tools/call", Search()))["result"];

        Assert.True(JsonNode.DeepEquals(first, again), again!.ToJsonString());
    }

    // The handshake of the revisions before 2026-07-28: initialize, its answer, and the note that it arrived.
    private async Task<JsonObject> InitializeAsync(string revision)
    {
        var answer = await AskAsync("initialize", new JsonObject
        {
            ["protocolVersion"] = revision,
            ["capabilities"] = new JsonObject(),
            ["clientInfo"] = new JsonObject { ["name"] = "the test", ["version"] = "0" },
        });
        await SendAsync(new JsonObject { ["jsonrpc"] = "2.0", ["method"] = "notifications/initialized" });
        return answer["result"]!.AsObject();
    }

    private async Task<JsonObject> AskAsync(string method, JsonObject parameters)
    {
        var id = ++_id;
        await SendAsync(new JsonObject { ["jsonrpc"] = "2.0", ["id"] = id, ["method"] = method, ["params"] = parameters });
        using var patience = new CancellationTokenSource(TimeSpan.FromSeconds(30));
        while (true)
        {
            var line = await _answers!.ReadLineAsync(patience.Token) ?? throw new InvalidOperationException($"The server closed before it answered {method}.");
            var message = JsonNode.Parse(line)!.AsObject();
            // A note the server sends unasked has no id, and is not the answer waited for.
            if (message["id"]?.GetValue<int>() == id)
                return message;
        }
    }

    private async Task SendAsync(JsonObject message)
    {
        await _requests!.WriteAsync(Encoding.UTF8.GetBytes(message.ToJsonString(new JsonSerializerOptions()) + "\n"));
        await _requests.FlushAsync();
    }
}
