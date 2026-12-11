using System.Reflection;
using System.Text.Json;
using ModelContextProtocol;
using ModelContextProtocol.Protocol;
using ModelContextProtocol.Server;

namespace ExGrid.Mcp;

/// <summary>
/// The server a client speaks to (ADR-0540 section 6): the official SDK's, with the three tools on it.
/// It holds no state between calls, and a call reads nothing but the documentation it was made with.
/// </summary>
internal static class DocsServer
{
    /// <summary>The name both packages' servers give themselves.</summary>
    internal const string Name = "exgrid-docs";

    /// <summary>The title both packages' servers give themselves.</summary>
    internal const string Title = "ExGrid documentation";

    /// <summary>What a client is told the server is for, with what its text is the documentation of.</summary>
    internal static string InstructionsOf(Docs docs) =>
        "The documentation of the ExGrid family (ExGrid, ExSheet, ExPivot, ExChart and ExBoard: Excel-like components for React "
        + $"and for Blazor), as of {docs.AsOf}. Before writing code that uses these packages, find the page with search_docs or "
        + "list_pages and read it with read_page: the family differs from other grids in ways its pages say and a guess does not. "
        + "The text is carried in this package and no call leaves this machine. It is of one version: if the project has another "
        + "installed, start this server at that version.";

    /// <summary>The options of a server over <paramref name="docs"/>, which says it is <paramref name="version"/>.</summary>
    internal static McpServerOptions OptionsOf(Docs docs, string version)
    {
        var listed = new ListToolsResult
        {
            Tools =
            [
                .. Tools.All.Select(tool => new Tool
                {
                    Name = tool.Name,
                    Title = tool.Title,
                    Description = tool.Description,
                    InputSchema = JsonSerializer.SerializeToElement(Tools.SchemaOf(tool)),
                    Annotations = new ToolAnnotations { ReadOnlyHint = true, DestructiveHint = false, IdempotentHint = true, OpenWorldHint = false },
                }),
            ],
        };
        return new McpServerOptions
        {
            ServerInfo = new Implementation { Name = Name, Title = Title, Version = version },
            ServerInstructions = InstructionsOf(docs),
            Capabilities = new ServerCapabilities { Tools = new ToolsCapability() },
            Handlers = new McpServerHandlers
            {
                ListToolsHandler = (_, _) => ValueTask.FromResult(listed),
                CallToolHandler = (request, _) =>
                {
                    if (request.Params is not { } call || !Tools.Has(call.Name))
                        throw new McpProtocolException($"Tool {request.Params?.Name} not found", McpErrorCode.InvalidParams);
                    var answer = Tools.Call(docs, call.Name, call.Arguments is { } arguments ? arguments : []);
                    return ValueTask.FromResult(new CallToolResult
                    {
                        Content = [new TextContentBlock { Text = answer.Text }],
                        IsError = answer.Refused,
                    });
                },
            },
        };
    }

    /// <summary>The version this package was built as: the family's one version, without what a build adds after <c>+</c>.</summary>
    internal static string PackageVersion()
    {
        var version = typeof(DocsServer).Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion
            ?? throw new InvalidOperationException("The server's assembly names no version.");
        var build = version.IndexOf('+', StringComparison.Ordinal);
        return build < 0 ? version : version[..build];
    }

    /// <summary>
    /// The documentation this package carries, which its build embeds from the file the Docs tool wrote.
    /// A package built without it cannot answer, and says so in place of starting.
    /// </summary>
    internal static Docs CarriedDocs()
    {
        using var stream = typeof(DocsServer).Assembly.GetManifestResourceStream("docs.json")
            ?? throw new InvalidOperationException(
                "This build of ExGrid.Mcp carries no documentation. Write it first, from dotnet/: "
                + "dotnet run --project samples/ExGrid.Docs.Markdown -- --bundle ../packages/mcp/docs.json");
        using var bytes = new MemoryStream();
        stream.CopyTo(bytes);
        return new Docs(bytes.GetBuffer().AsSpan(0, (int)bytes.Length));
    }
}
