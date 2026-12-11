// The documentation a server carries, and the three answers it gives from it (ADR-0540). Nothing here
// knows the protocol: an answer is text, and whether it is a refusal. `ExGrid.Mcp` gives the same
// answers from the same file, character for character, and tests/cases/mcp holds both to them, so every
// sentence written here is written there too.

/** What a tool answers: its text, and whether the text refuses the call. */
export interface Answer {
    readonly text: string;
    readonly refused: boolean;
}

interface Page {
    readonly name: string;
    readonly title: string;
    readonly group: number;
    readonly type: boolean;
    readonly text: string;
}

interface Section {
    readonly page: number;
    readonly level: number;
    readonly start: number;
    readonly ownEnd: number;
    readonly end: number;
    readonly anchor: string;
    readonly path: readonly string[];
}

/** The format of the bundle this server reads. A file of another is refused whole. */
const format = 1;

/**
 * The documentation of one version: every page's text, where each section lies, and for every term the
 * sections that hold it with a weight. The bundle is written by the tool that writes the Docs Site as text.
 */
export class Docs {
    readonly #asOf: string;
    readonly #site: string;
    readonly #bound: number;
    readonly #index: string;
    readonly #groups: readonly string[];
    readonly #pages: readonly Page[];
    readonly #byName: ReadonlyMap<string, number>;
    readonly #sections: readonly Section[];
    readonly #terms: ReadonlyMap<string, readonly number[]>;

    /** Reads a bundle's text. A file that is not a bundle of this format throws: it is a broken package. */
    constructor(bundle: string) {
        const read: unknown = JSON.parse(bundle);
        if (numberOf(field(read, 'format')) !== format) {
            throw new Error(`The documentation is in a format this server does not read: ${JSON.stringify(field(read, 'format'))}, where it reads ${format}.`);
        }
        this.#asOf = textOf(field(read, 'asOf'));
        this.#site = textOf(field(read, 'site'));
        this.#bound = numberOf(field(read, 'bound'));
        this.#index = textOf(field(read, 'index'));
        this.#groups = listOf(field(read, 'groups')).map(textOf);
        this.#pages = listOf(field(read, 'pages')).map(page => ({
            name: textOf(field(page, 'name')),
            title: textOf(field(page, 'title')),
            group: numberOf(field(page, 'group')),
            type: field(page, 'type') === true,
            text: textOf(field(page, 'text')),
        }));
        this.#byName = new Map(this.#pages.map((page, at) => [page.name, at]));
        this.#sections = listOf(field(read, 'sections')).map(entry => {
            const section = listOf(entry);
            return {
                page: numberOf(section[0]),
                level: numberOf(section[1]),
                start: numberOf(section[2]),
                ownEnd: numberOf(section[3]),
                end: numberOf(section[4]),
                anchor: textOf(section[5]),
                path: listOf(section[6]).map(textOf),
            };
        });
        const held = field(read, 'terms');
        if (typeof held !== 'object' || held === null) {
            throw new Error('The documentation holds no terms.');
        }
        this.#terms = new Map(Object.entries(held).map(([term, sections]) => [term, listOf(sections).map(numberOf)]));
    }

    /** What the documentation is of, as every answer says it: a version, or a branch at a commit. */
    get asOf(): string {
        return this.#asOf;
    }

    /** `list_pages`: the list of every page, or the pages of one group. */
    listPages(product: string | undefined): Answer {
        if (product === undefined) {
            return answer(`${this.#index}\nA page's name for read_page is its address after ${this.#site}, without ".md": exgrid/clipboard. `
                + 'The pages of the .NET types, which reference/api lists, are named the same way.\n');
        }
        const group = this.#group(product);
        if (typeof group !== 'number') {
            return group;
        }
        const lines = [`The documentation of ${this.#asOf}.`, '', `## ${this.#groupName(group)}`, ''];
        let types = 0;
        for (const page of this.#pages) {
            if (page.group !== group) {
                continue;
            }
            if (page.type) {
                types++;
            } else {
                lines.push(`- ${page.name} | ${page.title}`);
            }
        }
        if (lines.length === 4 && types === 0) {
            lines.push('No page of this group is written as text. list_pages without "product" says what the group holds.');
        }
        if (types > 0) {
            lines.push('', `${types} pages of .NET types are in this group too. reference/api lists them, and search_docs finds one by its name.`);
        }
        return answer(`${lines.join('\n')}\n`);
    }

    /** `search_docs`: the sections that hold the query's terms, best first, and at most `shown` of them. */
    searchDocs(query: string, product: string | undefined, shown: number): Answer {
        const group = product === undefined ? undefined : this.#group(product);
        if (typeof group === 'object') {
            return group;
        }
        const asked = [...new Set(terms(query))];
        if (asked.length === 0) {
            return refusal(`"${query}" holds no word or number to search for.`);
        }
        // For each section, how many of the terms it holds and the sum of their weights there.
        const held = new Map<number, { terms: number; sum: number }>();
        for (const term of asked) {
            const sections = this.#terms.get(term);
            if (sections === undefined) {
                continue;
            }
            for (let at = 0; at < sections.length; at += 2) {
                const section = number(sections, at);
                if (group !== undefined && this.#page(this.#section(section).page).group !== group) {
                    continue;
                }
                const so = held.get(section);
                if (so === undefined) {
                    held.set(section, { terms: 1, sum: number(sections, at + 1) });
                } else {
                    so.terms++;
                    so.sum += number(sections, at + 1);
                }
            }
        }
        const where = group === undefined ? '' : ` in ${this.#groupName(group)}`;
        if (held.size === 0) {
            return answer(`The documentation of ${this.#asOf}.\nNo section matches "${query}"${where}. list_pages lists every page.\n`);
        }
        const best = [...held].toSorted(([a, x], [b, y]) => (y.terms - x.terms !== 0 ? y.terms - x.terms : y.sum - x.sum !== 0 ? y.sum - x.sum : a - b));
        const lines = [
            `The documentation of ${this.#asOf}.`,
            `${Math.min(shown, best.length)} of ${best.length} sections match "${query}"${where}, best first.`,
            '',
        ];
        best.slice(0, shown).forEach(([id], at) => {
            const section = this.#section(id);
            const page = this.#page(section.page);
            const name = section.anchor === '' ? page.name : `${page.name}#${section.anchor}`;
            lines.push(`${at + 1}. ${name} | ${[page.title, ...section.path].join(' > ')} | ${section.end - section.start} characters`);
        });
        lines.push('', 'Read one with read_page: "page" is the name before #, and "section" the name after it.');
        return answer(`${lines.join('\n')}\n`);
    }

    /** `read_page`: a page, or one section of it, whole; or its outline where it is over the bound. */
    readPage(page: string, section: string | undefined): Answer {
        let name = trim(page);
        let anchor = section === undefined ? undefined : trim(section);
        if (name.startsWith(this.#site)) {
            name = name.slice(this.#site.length);
        }
        const hash = name.indexOf('#');
        if (hash >= 0) {
            if (anchor !== undefined) {
                return refusal('Give the section once: after # in "page", or as "section".');
            }
            anchor = name.slice(hash + 1);
            name = name.slice(0, hash);
        }
        if (name.startsWith('/')) {
            name = name.slice(1);
        }
        if (name.endsWith('.md')) {
            name = name.slice(0, -3);
        }
        // Every page's name is written in small letters, so a name is matched whatever the case of its own.
        const at = this.#byName.get(lower(name));
        if (at === undefined) {
            return refusal(`No page is named "${name}". list_pages lists every page, and search_docs finds one by what it says.`);
        }
        const found = this.#page(at);
        name = found.name;
        const sections = this.#sections.filter(candidate => candidate.page === at && candidate.level > 1);
        if (anchor === undefined) {
            if (found.text.length <= this.#bound) {
                return answer(found.text);
            }
            if (sections.length === 0) {
                return answer(`This page is ${found.text.length} characters, and it has no sections to read it by.\n\n${found.text}`);
            }
            const lead = this.#sections.find(candidate => candidate.page === at && candidate.level === 1);
            if (lead === undefined) {
                throw new Error(`Internal: the page ${name} has no title.`);
            }
            return answer(`${trimEnd(found.text.slice(0, lead.ownEnd))}\n\n`
                + `This page is ${found.text.length} characters, more than is answered at once. Its sections, each read with read_page and "section":\n\n`
                + outline(sections, 2));
        }
        if (anchor.startsWith('#')) {
            anchor = anchor.slice(1);
        }
        const wanted = sections.find(candidate => candidate.anchor === anchor);
        if (wanted === undefined) {
            return refusal(sections.length === 0
                ? `The page ${name} has no sections.`
                : `The page ${name} has no section "${anchor}". Its sections: ${sections.map(candidate => candidate.anchor).join(', ')}.`);
        }
        const from = `From ${name} (${found.title}), the documentation of ${this.#asOf}.\n\n`;
        const size = wanted.end - wanted.start;
        // A section runs to the next heading, so all but a page's last end with an empty line: left out.
        const whole = `${trimEnd(found.text.slice(wanted.start, wanted.end))}\n`;
        if (size <= this.#bound) {
            return answer(from + whole);
        }
        const under = sections.filter(candidate => candidate.start > wanted.start && candidate.start < wanted.end);
        if (under.length === 0) {
            return answer(`${from}This section is ${size} characters.\n\n${whole}`);
        }
        return answer(`${from}${trimEnd(found.text.slice(wanted.start, wanted.ownEnd))}\n\n`
            + `This section is ${size} characters, more than is answered at once. The sections under it:\n\n`
            + outline(under, wanted.level + 1));
    }

    // The group a caller names, whatever the case of its ASCII letters; or the refusal that lists the groups.
    #group(product: string): number | Answer {
        const wanted = lower(trim(product));
        const at = this.#groups.findIndex(group => lower(group) === wanted);
        return at >= 0 ? at : refusal(`No group of pages is named "${product}". The groups are: ${this.#groups.join(', ')}.`);
    }

    #groupName(at: number): string {
        const group = this.#groups[at];
        if (group === undefined) {
            throw new Error(`Internal: the documentation has no group ${at}.`);
        }
        return group;
    }

    #page(at: number): Page {
        const page = this.#pages[at];
        if (page === undefined) {
            throw new Error(`Internal: the documentation has no page ${at}.`);
        }
        return page;
    }

    #section(at: number): Section {
        const section = this.#sections[at];
        if (section === undefined) {
            throw new Error(`Internal: the documentation has no section ${at}.`);
        }
        return section;
    }
}

/**
 * The terms of a query: each run of ASCII letters and digits in lower case, and, where the run is several
 * words written as one (`CopyAnswer`, `utf8Text`), each of its words too. A term of one character is
 * left out. The bundle's terms were split by this rule, which is the only one the server shares with it.
 */
export function terms(text: string): readonly string[] {
    const found: string[] = [];
    let start = -1;
    for (let i = 0; i <= text.length; i++) {
        const inside = i < text.length && isLetterOrDigit(text.charCodeAt(i));
        if (inside && start < 0) {
            start = i;
        }
        if (inside || start < 0) {
            continue;
        }
        const run = text.slice(start, i);
        start = -1;
        if (run.length > 1) {
            found.push(lower(run));
        }
        const words: string[] = [];
        let from = 0;
        for (let j = 1; j <= run.length; j++) {
            if (j < run.length && !breaks(run, j)) {
                continue;
            }
            words.push(run.slice(from, j));
            from = j;
        }
        if (words.length > 1) {
            found.push(...words.filter(word => word.length > 1).map(lower));
        }
    }
    return found;
}

// A word ends in a run before a capital that follows a small letter or a digit, before a capital that
// begins a word after capitals (the P of XMLParser), and between a letter and a digit.
function breaks(run: string, at: number): boolean {
    const before = run.charCodeAt(at - 1);
    const here = run.charCodeAt(at);
    if (isDigit(before) !== isDigit(here)) {
        return true;
    }
    if (!isUpper(here)) {
        return false;
    }
    return !isUpper(before) || (at + 1 < run.length && isLower(run.charCodeAt(at + 1)));
}

function isUpper(code: number): boolean {
    return code >= 65 && code <= 90;
}

function isLower(code: number): boolean {
    return code >= 97 && code <= 122;
}

function isDigit(code: number): boolean {
    return code >= 48 && code <= 57;
}

function isLetterOrDigit(code: number): boolean {
    return isUpper(code) || isLower(code) || isDigit(code);
}

// ASCII's capitals made small and nothing else touched, so that both servers compare alike whatever
// either language's own rule for a letter outside ASCII is.
function lower(text: string): string {
    let made = '';
    for (let i = 0; i < text.length; i++) {
        const code = text.charCodeAt(i);
        made += isUpper(code) ? String.fromCharCode(code + 32) : text.charAt(i);
    }
    return made;
}

// Spaces and line ends taken from both ends, and from the end: those two characters and no other, for
// the same reason as `lower`.
function trim(text: string): string {
    let start = 0;
    while (start < text.length && isBlank(text.charCodeAt(start))) {
        start++;
    }
    return trimEnd(text.slice(start));
}

function trimEnd(text: string): string {
    let end = text.length;
    while (end > 0 && isBlank(text.charCodeAt(end - 1))) {
        end--;
    }
    return text.slice(0, end);
}

function isBlank(code: number): boolean {
    return code === 32 || code === 10;
}

// A page's or a section's sections, one a line, each under the one it lies in.
function outline(sections: readonly Section[], top: number): string {
    return sections
        .map(section => `${'  '.repeat(section.level - top)}- ${section.anchor} | ${heading(section)} | ${section.end - section.start} characters\n`)
        .join('');
}

function heading(section: Section): string {
    const own = section.path.at(-1);
    if (own === undefined) {
        throw new Error(`Internal: the section ${section.anchor} has no heading.`);
    }
    return own;
}

function answer(text: string): Answer {
    return { text, refused: false };
}

/** A refusal: its sentence, ended as every answer is. */
export function refusal(text: string): Answer {
    return { text: `${text}\n`, refused: true };
}

function field(value: unknown, name: string): unknown {
    if (typeof value !== 'object' || value === null || !(name in value)) {
        throw new Error(`The documentation holds no '${name}' where one is read.`);
    }
    return (value as Readonly<Record<string, unknown>>)[name]; // oxlint-disable-line typescript/no-unsafe-type-assertion -- an object that has the key, checked above
}

function textOf(value: unknown): string {
    if (typeof value !== 'string') {
        throw new Error(`The documentation holds ${JSON.stringify(value)} where text is read.`);
    }
    return value;
}

function numberOf(value: unknown): number {
    if (typeof value !== 'number' || !Number.isInteger(value)) {
        throw new Error(`The documentation holds ${JSON.stringify(value)} where a whole number is read.`);
    }
    return value;
}

function listOf(value: unknown): readonly unknown[] {
    if (!Array.isArray(value)) {
        throw new Error(`The documentation holds ${JSON.stringify(value)} where a list is read.`);
    }
    return value;
}

function number(list: readonly number[], at: number): number {
    const value = list[at];
    if (value === undefined) {
        throw new Error(`Internal: index ${at} is outside a list of ${list.length}.`);
    }
    return value;
}
