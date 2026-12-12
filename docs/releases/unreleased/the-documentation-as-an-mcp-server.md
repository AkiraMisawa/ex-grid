Product: ExGrid
Kind: Added
Docs: ai#the-mcp-server
ADR: 0540

The family's documentation comes as a Model Context Protocol server for a coding agent, in two packages that answer
alike: `@ex-grid/mcp` on npm, started with `npx -y @ex-grid/mcp@<version>`, and `ExGrid.Mcp` on NuGet, started with
`dnx ExGrid.Mcp@<version> --yes`. The package carries the text of its own version, so the server needs no key, opens no
connection, and answers for the version a project has installed. Its tools are `list_pages`, `search_docs` and
`read_page`; a page too large to answer at once is answered as the list of its sections, never as its first part.
