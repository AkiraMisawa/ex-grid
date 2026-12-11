// The server a client speaks to (ADR-0540 section 6): the official SDK's, with the three tools on it.
// It holds no state between calls, and a call reads nothing but the documentation it was made with.
import { McpServer } from '@modelcontextprotocol/server';
import type { StandardSchemaWithJSON } from '@modelcontextprotocol/server';
import type { Docs } from './docs';
import { call, schemaOf, tools } from './tools';

/** The name both packages' servers give themselves. */
export const serverName = 'exgrid-docs';

/** What a client is told the server is for, with what its text is the documentation of. */
export function instructionsOf(docs: Docs): string {
    return `The documentation of the ExGrid family (ExGrid, ExSheet, ExPivot, ExChart and ExBoard: Excel-like components for React `
        + `and for Blazor), as of ${docs.asOf}. Before writing code that uses these packages, find the page with search_docs or `
        + 'list_pages and read it with read_page: the family differs from other grids in ways its pages say and a guess does not. '
        + 'The text is carried in this package and no call leaves this machine. It is of one version: if the project has another '
        + 'installed, start this server at that version.';
}

/** A server over `docs`, which says it is `version`. */
export function serverOf(docs: Docs, version: string): McpServer {
    const server = new McpServer(
        { name: serverName, title: 'ExGrid documentation', version },
        { capabilities: { tools: {} }, instructions: instructionsOf(docs) });
    for (const tool of tools) {
        server.registerTool(
            tool.name,
            {
                title: tool.title,
                description: tool.description,
                inputSchema: unchecked(schemaOf(tool)),
                annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
            },
            given => {
                const answer = call(docs, tool.name, given);
                return { content: [{ type: 'text', text: answer.text }], isError: answer.refused };
            });
    }
    return server;
}

// A schema that is told to a client and checks nothing: the arguments are read in tools.ts, where a
// refusal's words are this server's own and the same as the other's.
function unchecked(schema: Readonly<Record<string, unknown>>): StandardSchemaWithJSON {
    return {
        '~standard': {
            version: 1,
            vendor: 'ex-grid',
            validate: value => ({ value }),
            jsonSchema: { input: () => ({ ...schema }), output: () => ({ ...schema }) },
        },
    };
}
