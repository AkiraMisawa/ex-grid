// The server as a client meets it (ADR-0540 sections 4 and 6): what it says it is, the tools it lists,
// which tests/cases/mcp/tools.json holds both packages' servers to, and a call carried by the protocol.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { describe, expect, it } from 'vitest';
import { Docs } from '../src/docs';
import { instructionsOf, serverName, serverOf } from '../src/server';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../tests/cases/mcp');
const docs = new Docs(fs.readFileSync(path.join(root, 'bundle', 'bundle.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(path.join(root, 'tools.json'), 'utf8')) as {
    readonly kind: string;
    readonly instructions: string;
    readonly tools: readonly unknown[];
};

async function connected(): Promise<Client> {
    const [ours, theirs] = InMemoryTransport.createLinkedPair();
    await serverOf(docs, '1.2.3').connect(theirs);
    const client = new Client({ name: 'the test', version: '0' });
    await client.connect(ours);
    return client;
}

describe('the MCP server', () => {
    it('ADR-0540: says what it is, its version, and what its text is the documentation of', async () => {
        const client = await connected();
        expect(client.getServerVersion()).toEqual({ name: serverName, title: 'ExGrid documentation', version: '1.2.3' });
        expect(client.getInstructions()).toBe(instructionsOf(docs));
        expect(instructionsOf(docs)).toBe(expected.instructions);
        await client.close();
    });

    it('ADR-0540: lists the three tools as tools.json writes them, which ExGrid.Mcp is held to as well', async () => {
        const client = await connected();
        expect(expected.kind).toBe('mcpTools');
        expect((await client.listTools()).tools).toEqual(expected.tools);
        await client.close();
    });

    it('ADR-0540: has no resources and no prompts', async () => {
        const client = await connected();
        expect(client.getServerCapabilities()?.resources).toBeUndefined();
        expect(client.getServerCapabilities()?.prompts).toBeUndefined();
        await client.close();
    });

    it('ADR-0540: answers a call as text, and a refusal as text that says it is an error', async () => {
        const client = await connected();
        const read = await client.callTool({ name: 'read_page', arguments: { page: 'index' } });
        expect(read.isError).toBe(false);
        expect(read.content).toEqual([{ type: 'text', text: fs.readFileSync(path.join(root, 'site/index.md'), 'utf8') }]);
        const refused = await client.callTool({ name: 'read_page', arguments: { page: 'no/such' } });
        expect(refused.isError).toBe(true);
        expect(refused.content).toEqual([{ type: 'text', text: 'No page is named "no/such". list_pages lists every page, and search_docs finds one by what it says.\n' }]);
        await client.close();
    });

    it('ADR-0540: answers the same call the same way whatever was asked before it', async () => {
        const client = await connected();
        const first = await client.callTool({ name: 'search_docs', arguments: { query: 'paste' } });
        await client.callTool({ name: 'read_page', arguments: { page: 'exgrid/columns' } });
        await client.callTool({ name: 'search_docs', arguments: { query: 'width', limit: 1 } });
        expect(await client.callTool({ name: 'search_docs', arguments: { query: 'paste' } })).toEqual(first);
        await client.close();
    });
});
