# @ex-grid/mcp

The documentation of the ExGrid family for a coding agent: a [Model Context Protocol](https://modelcontextprotocol.io/)
server that answers from the text of the version it carries. It needs no key, opens no connection and reads no
file but its own: the pages are in the package, and it declares no dependency.

It is one of the packages of the ExGrid family: Excel-like grids, sheets, pivot tables and charts for reading
money and risk numbers, published to npm under `@ex-grid` and to NuGet for Blazor, at one shared version. The
same server is `ExGrid.Mcp` on NuGet, for a machine with the .NET SDK and no Node.

## Start it

The server speaks over standard input and output, and a client starts it. Name the version the project has
installed, so that the agent reads the documentation of that version:

```json
{
  "mcpServers": {
    "exgrid": {
      "command": "npx",
      "args": ["-y", "@ex-grid/mcp@<version>"]
    }
  }
}
```

It runs on Node 20 and later.

## What it answers

| Tool | Answers |
|---|---|
| `list_pages` | Every page with what it covers, or the pages of one product |
| `search_docs` | The sections that say most about a query, best first |
| `read_page` | A page as Markdown, or one section of it |

Nothing is cut: a page too large to answer at once is answered as the list of its sections. Nothing is guessed:
a page or a section that names nothing is refused, and the refusal says how to find the names.

## Documentation

[Using ExGrid with AI tools](https://akiramisawa.github.io/ex-grid/ai) on the documentation site says how to
connect it to each client, and every version's [Release Notes](https://akiramisawa.github.io/ex-grid/release-notes)
say what changed.

## License

MIT
