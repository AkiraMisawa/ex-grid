// The program `dnx ExGrid.Mcp` starts (ADR-0540): a Model Context Protocol server over standard input and
// output that answers from the documentation it carries, the text of the version this package is. It
// opens no connection and reads no file.
using ExGrid.Mcp;
using ModelContextProtocol.Server;

var options = DocsServer.OptionsOf(DocsServer.CarriedDocs(), DocsServer.PackageVersion());
await using var transport = new StdioServerTransport(options);
await using var server = McpServer.Create(transport, options);
await server.RunAsync();
