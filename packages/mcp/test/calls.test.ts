// Runs the shared calls of tests/cases/mcp/calls.json (ADR-0540 section 5), which xUnit runs against
// ExGrid.Mcp as well: each is a tool, the arguments a client sent, and the answer, character for character.
// Both read the documentation of tests/cases/mcp/bundle/bundle.json, which the Docs tool wrote from site/ beside it.
//
// EXGRID_WRITE_MCP_CASES=1 writes each case's answer instead of comparing it; the diff is read like any other.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { Docs, terms } from '../src/docs';
import { call } from '../src/tools';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../tests/cases/mcp');
const file = path.join(root, 'calls.json');
const writeCases = process.env['EXGRID_WRITE_MCP_CASES'] === '1';

interface Case {
    readonly name: string;
    readonly tool: string;
    readonly arguments?: unknown;
    refused: boolean;
    text: string;
}

interface Cases {
    readonly about: string;
    readonly kind: string;
    readonly cases: Case[];
}

const docs = new Docs(fs.readFileSync(path.join(root, 'bundle', 'bundle.json'), 'utf8'));
const read = JSON.parse(fs.readFileSync(file, 'utf8')) as Cases;

describe('the shared calls of an MCP server', () => {
    it('is the file this runner reads', () => {
        expect(read.kind).toBe('mcpCalls');
        expect(read.cases.length).toBeGreaterThan(0);
    });

    it.each(read.cases)('$name', one => {
        const answer = call(docs, one.tool, one.arguments);
        if (writeCases) {
            one.refused = answer.refused;
            one.text = answer.text;
            fs.writeFileSync(file, `${JSON.stringify(read, null, 2)}\n`);
            return;
        }
        expect(answer.text).toBe(one.text);
        expect(answer.refused).toBe(one.refused);
        // Every answer ends its last line, and is nothing a client would have to trim.
        expect(answer.text.endsWith('\n')).toBe(true);
    });

    // The same table as ExGrid.Mcp.Tests' A_query_is_split_into_terms.
    it.each([
        ['CopyAnswer', 'copyanswer copy answer'],
        ['utf8Text', 'utf8text utf text'],
        ['XMLParser2', 'xmlparser2 xml parser'],
        ['paste-shape, PASTE', 'paste shape paste'],
        ['a I x', ''],
        ['Größe 日本語 width', 'gr width'],
    ])('ADR-0540: the terms of the query %j are split as the index\'s were', (query, expected) => {
        expect(terms(query).join(' ')).toBe(expected);
    });

    it('ADR-0540: a call for a tool the server does not have is the protocol\'s to refuse, not an answer', () => {
        expect(() => call(docs, 'write_page', {})).toThrow(/no tool is named write_page/);
    });
});
