// What `npm create @ex-grid` does once its arguments are read: it copies the template for the Chrome asked for into a
// new directory and writes the application's manifest (ADR-0550). It asks nothing and guesses nothing: a directory
// that holds something, a name npm would refuse and a Starter that was never packed are each refused by name.
import fs from 'node:fs';
import path from 'node:path';

/** The Chromes a Starter application can be drawn with: the built-in one, or a design system's Wrapper. */
export const chromes = ['builtin', 'mantine', 'mui'] as const;

/** One of {@link chromes}. */
export type StarterChrome = (typeof chromes)[number];

/** What a Starter application is made from. */
export interface StarterRequest {
    /** The directory of this package, which holds `template` and each Chrome's overlay beside it. */
    readonly templates: string;
    /** The directory to write, which must not exist or must be empty. */
    readonly directory: string;
    /** The Chrome the application draws its grid with. */
    readonly chrome: StarterChrome;
    /** The family's version the application takes: this Starter's own. */
    readonly version: string;
}

/** What a Starter application was written as. */
export interface StarterResult {
    /** The application's name in its manifest: the directory's own name. */
    readonly name: string;
    /** Every file written, relative to the directory, in order. */
    readonly files: readonly string[];
}

/** A request the Starter refuses, with the words to show. */
export class StarterRefusal extends Error {
    override readonly name = 'StarterRefusal';
}

/** The version the workspace's manifests carry, which only a pack replaces. */
const devVersion = '0.0.0-dev';

/** A file npm would not carry under its own name, and the name it is written as. */
const renamed: ReadonlyMap<string, string> = new Map([['_gitignore', '.gitignore']]);

/** npm's rule for an unscoped package name, which a directory's name must meet to be the application's. */
const packageName = /^[a-z0-9][a-z0-9._-]*$/;

/** Whether `value` is one of {@link chromes}. */
export function isChrome(value: string): value is StarterChrome {
    return chromes.some(chrome => chrome === value);
}

/** Writes the application, or throws a {@link StarterRefusal} having written nothing. */
export function scaffold(request: StarterRequest): StarterResult {
    if (request.version === devVersion) {
        throw new StarterRefusal(`This Starter was not packed: it would write an application on ${devVersion}, which no registry holds. Run it from npm, as "npm create @ex-grid".`);
    }
    const directory = path.resolve(request.directory);
    const name = path.basename(directory);
    if (!packageName.test(name) || name.length > 214) {
        throw new StarterRefusal(`'${name}' cannot be the application's name in its package.json: npm takes lowercase letters, digits, '.', '_' and '-', starting with a letter or a digit. Give a directory named that way.`);
    }
    if (fs.existsSync(directory)) {
        if (!fs.statSync(directory).isDirectory()) {
            throw new StarterRefusal(`${directory} is a file. Give a directory that does not exist yet, or an empty one.`);
        }
        const held = fs.readdirSync(directory);
        if (held.length > 0) {
            throw new StarterRefusal(`${directory} is not empty (it holds ${held.length === 1 ? `'${String(held[0])}'` : `${String(held.length)} entries`}). Give a directory that does not exist yet, or an empty one: the Starter overwrites nothing.`);
        }
    }

    // The built-in Chrome's application, then the files a Wrapper's replaces: its manifest, the module that starts the
    // application under the design system's provider, and the page.
    const layers = [path.join(request.templates, 'template')];
    if (request.chrome !== 'builtin') {
        layers.push(path.join(request.templates, `template-${request.chrome}`));
    }
    const sources = new Map<string, string>();
    for (const layer of layers) {
        for (const file of filesUnder(layer)) {
            sources.set(file, path.join(layer, file));
        }
    }

    const files: string[] = [];
    for (const [file, source] of [...sources].toSorted(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
        const base = path.basename(file);
        const written = path.join(path.dirname(file), renamed.get(base) ?? base);
        const target = path.join(directory, written);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        if (file === 'package.json') {
            fs.writeFileSync(target, manifestFor(fs.readFileSync(source, 'utf8'), name, request.version));
        } else {
            fs.copyFileSync(source, target);
        }
        files.push(written.split(path.sep).join('/'));
    }
    return { name, files };
}

/** Every file under `directory`, relative to it. */
function filesUnder(directory: string): string[] {
    if (!fs.existsSync(directory)) {
        throw new Error(`The Starter holds no ${directory}: it was packed without one of its templates.`);
    }
    return fs.readdirSync(directory, { recursive: true, withFileTypes: true })
        .filter(entry => entry.isFile())
        .map(entry => path.relative(directory, path.join(entry.parentPath, entry.name)));
}

/** A template's manifest with the application's name, and the family at exactly `version`. */
function manifestFor(template: string, name: string, version: string): string {
    const manifest: unknown = JSON.parse(template);
    if (!isRecord(manifest) || !isRecord(manifest['dependencies'])) {
        throw new Error("A template's package.json names no dependencies.");
    }
    const dependencies = Object.fromEntries(Object.entries(manifest['dependencies']).map(([dependency, range]) => {
        if (!dependency.startsWith('@ex-grid/')) {
            return [dependency, range];
        }
        if (range !== devVersion) {
            throw new Error(`A template's package.json takes ${dependency} at '${String(range)}', where it writes '${devVersion}' and the Starter writes its own version.`);
        }
        return [dependency, version];
    }));
    return `${JSON.stringify({ ...manifest, name, dependencies }, null, 2)}\n`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
