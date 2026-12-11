// The three tools as a client is told of them, and a call's arguments read (ADR-0540 section 4).
// `ExGrid.Mcp` says the same names, titles, descriptions and schemas, and tests/cases/mcp/tools.json
// holds both to them. Neither SDK checks an argument: a call is checked here, so that what is refused,
// and in which words, is the same from either server.
import type { Answer, Docs } from './docs';
import { refusal } from './docs';

/** One argument of a tool. */
export interface Argument {
    readonly name: string;
    /** Text, or a whole number between two bounds. */
    readonly kind: 'text' | 'count';
    readonly needed: boolean;
    readonly description: string;
}

/** A tool as `tools/list` names it. */
export interface Tool {
    readonly name: string;
    readonly title: string;
    readonly description: string;
    readonly arguments: readonly Argument[];
}

/** The fewest and the most sections `search_docs` answers, and how many it answers when not told. */
export const limits = { least: 1, most: 50, unlessSaid: 10 } as const;

const product: Argument = {
    name: 'product',
    kind: 'text',
    needed: false,
    description: 'A group of pages, as list_pages heads it: "ExGrid", "ExSheet", "ExPivot", "Reference". Only that group is answered.',
};

/** The tools, in the order they are listed. */
export const tools: readonly Tool[] = [
    {
        name: 'list_pages',
        title: 'List the pages of the ExGrid documentation',
        description: 'Lists every page of the documentation of the ExGrid family (ExGrid, ExSheet, ExPivot, ExChart and ExBoard: '
            + 'Excel-like components for React and for Blazor) with what each page covers, after a few lines on what to know '
            + 'before reading. The text is of the one version this server was started at, and it is carried in the package: '
            + 'nothing is fetched. Start here when you do not know which page holds an answer.',
        arguments: [product],
    },
    {
        name: 'search_docs',
        title: 'Search the ExGrid documentation',
        description: 'Finds the sections of the ExGrid family\'s documentation that say most about the words of a query, best first: '
            + 'each with its page, its heading and its size. A name from code finds its section and its type '
            + '("GridColumn", "onCellEdit", "CopyAnswer"), and so do plain words ("paste refuses", "pinned columns"). '
            + 'It answers where to read, not the text: read a section with read_page.',
        arguments: [
            {
                name: 'query',
                kind: 'text',
                needed: true,
                description: 'Words or names to find, in English. A section that holds more of them comes first.',
            },
            product,
            {
                name: 'limit',
                kind: 'count',
                needed: false,
                description: `How many sections to answer, from ${limits.least} to ${limits.most}. ${limits.unlessSaid} unless said.`,
            },
        ],
    },
    {
        name: 'read_page',
        title: 'Read a page of the ExGrid documentation',
        description: 'Answers a page of the ExGrid family\'s documentation as Markdown, or one section of it: the prose, every Example\'s '
            + 'code under Blazor and under React, and the tables of parameters. Nothing is cut: a page too large to answer at once '
            + 'is answered as its lead and the list of its sections, each of which is then read by its name.',
        arguments: [
            {
                name: 'page',
                kind: 'text',
                needed: true,
                description: 'The page\'s name as list_pages and search_docs give it: "exgrid/clipboard", or a .NET type\'s, '
                    + '"reference/api/exgrid-gridcolumn-1". A name with "#" and a section after it reads that section.',
            },
            {
                name: 'section',
                kind: 'text',
                needed: false,
                description: 'A section of the page, by the name search_docs gives after "#" and a page\'s list of sections gives first: '
                    + '"copy". It is answered with the sections under it.',
            },
        ],
    },
];

/** The JSON Schema of a tool's arguments, as `tools/list` carries it. */
export function schemaOf(tool: Tool): Readonly<Record<string, unknown>> {
    return {
        type: 'object',
        properties: Object.fromEntries(tool.arguments.map(argument => [
            argument.name,
            argument.kind === 'text'
                ? { type: 'string', description: argument.description }
                : { type: 'integer', minimum: limits.least, maximum: limits.most, description: argument.description },
        ])),
        required: tool.arguments.filter(argument => argument.needed).map(argument => argument.name),
        additionalProperties: false,
    };
}

/**
 * Answers a call of the tool named `name` with what the client sent as its arguments. An argument the
 * tool does not take, one of the wrong kind and a needed one that is missing are each refused in a
 * sentence that says what the tool takes. `null` for an argument is the argument not given.
 */
export function call(docs: Docs, name: string, given: unknown): Answer {
    const tool = tools.find(candidate => candidate.name === name);
    if (tool === undefined) {
        throw new Error(`Internal: no tool is named ${name}.`);
    }
    if (given !== undefined && (typeof given !== 'object' || given === null || Array.isArray(given))) {
        return refusal(`The arguments of ${tool.name} are an object: ${takes(tool)}.`);
    }
    const sent = new Map(given === undefined ? [] : Object.entries(given));
    // The first in the order of their characters' codes, so that which of two is named does not depend
    // on the order a client wrote them in.
    const unknown = [...sent.keys()].filter(key => !tool.arguments.some(argument => argument.name === key)).toSorted(byCode)[0];
    if (unknown !== undefined) {
        return refusal(`${tool.name} takes no "${unknown}": ${takes(tool)}.`);
    }
    const text = new Map<string, string>();
    const counts = new Map<string, number>();
    for (const argument of tool.arguments) {
        const value: unknown = sent.get(argument.name);
        if (value === undefined || value === null) {
            if (argument.needed) {
                return refusal(`${tool.name} needs "${argument.name}": ${takes(tool)}.`);
            }
            continue;
        }
        if (argument.kind === 'text') {
            if (typeof value !== 'string') {
                return refusal(`"${argument.name}" is text, written in quotes.`);
            }
            text.set(argument.name, value);
        } else {
            if (typeof value !== 'number' || !Number.isInteger(value) || value < limits.least || value > limits.most) {
                return refusal(`"${argument.name}" is a whole number from ${limits.least} to ${limits.most}.`);
            }
            counts.set(argument.name, value);
        }
    }
    switch (tool.name) {
        case 'list_pages':
            return docs.listPages(text.get('product'));
        case 'search_docs': {
            const limit = counts.get('limit');
            return docs.searchDocs(needed(text, 'query'), text.get('product'), limit === undefined ? limits.unlessSaid : limit);
        }
        case 'read_page':
            return docs.readPage(needed(text, 'page'), text.get('section'));
        default:
            throw new Error(`Internal: the tool ${tool.name} has no answer.`);
    }
}

// What a tool takes, as a refusal ends: `it takes "query" (needed), "product" and "limit"`.
function takes(tool: Tool): string {
    const names = tool.arguments.map(argument => `"${argument.name}"${argument.needed ? ' (needed)' : ''}`);
    const last = names.at(-1);
    if (last === undefined) {
        throw new Error(`Internal: the tool ${tool.name} takes nothing.`);
    }
    return names.length === 1 ? `it takes ${last}` : `it takes ${names.slice(0, -1).join(', ')} and ${last}`;
}

function needed(text: ReadonlyMap<string, string>, name: string): string {
    const value = text.get(name);
    if (value === undefined) {
        throw new Error(`Internal: the argument ${name} was not read.`);
    }
    return value;
}

function byCode(a: string, b: string): number {
    return a < b ? -1 : a > b ? 1 : 0;
}
