#!/usr/bin/env node
// `npm create @ex-grid <directory> [-- --chrome builtin|mantine|mui]` (ADR-0550). The command line is the whole
// interface: nothing is asked, so a script, an agent and a person get the same application from the same line.
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromes, isChrome, scaffold, StarterRefusal } from './scaffold.js';

const usage = `Usage: npm create @ex-grid <directory> [-- --chrome <${chromes.join('|')}>]

Writes a Vite application for React and TypeScript into <directory>, with an ExGrid on its first page.

  --chrome <name>   What draws the grid's menus, panels and editor: builtin (the default), or a design
                    system's Wrapper, mantine or mui, with that design system set up around the page.
  --version         Prints this Starter's version, which is the version of the family it writes.
  --help            Prints this.
`;

/** This package's directory: the script is its dist/index.js. */
const home = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function ownVersion(): string {
    const manifest: unknown = JSON.parse(fs.readFileSync(path.join(home, 'package.json'), 'utf8'));
    if (typeof manifest !== 'object' || manifest === null || !('version' in manifest) || typeof manifest.version !== 'string') {
        throw new Error("The Starter's own package.json names no version.");
    }
    return manifest.version;
}

function run(argv: readonly string[]): number {
    let parsed;
    try {
        parsed = parseArgs({
            args: [...argv],
            allowPositionals: true,
            options: {
                chrome: { type: 'string', default: 'builtin' },
                version: { type: 'boolean', default: false },
                help: { type: 'boolean', default: false },
            },
        });
    } catch (error) { // oxlint-disable-line ex-grid/no-catch -- Node: parseArgs throws for an option it was not told of, and the Starter words the refusal
        process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n\n${usage}`);
        return 1;
    }
    const { values, positionals } = parsed;
    if (values.help) {
        process.stdout.write(usage);
        return 0;
    }
    if (values.version) {
        process.stdout.write(`${ownVersion()}\n`);
        return 0;
    }
    const [directory, ...rest] = positionals;
    if (directory === undefined) {
        process.stderr.write(`Name the directory to write.\n\n${usage}`);
        return 1;
    }
    if (rest.length > 0) {
        process.stderr.write(`One directory is written, and ${String(rest.length + 1)} were named: ${positionals.join(', ')}.\n\n${usage}`);
        return 1;
    }
    if (!isChrome(values.chrome)) {
        process.stderr.write(`'${values.chrome}' is not a Chrome this Starter writes: ${chromes.join(', ')}.\n\n${usage}`);
        return 1;
    }
    try {
        const result = scaffold({ templates: home, directory, chrome: values.chrome, version: ownVersion() });
        const shown = path.relative(process.cwd(), path.resolve(directory));
        process.stdout.write([
            `Wrote ${result.name}: ExGrid ${ownVersion()} for React${values.chrome === 'builtin' ? '' : `, drawn with ${values.chrome === 'mantine' ? 'Mantine' : 'MUI'}`}, ${String(result.files.length)} files.`,
            '',
            `  cd ${shown === '' ? '.' : shown}`,
            '  npm install',
            '  npm run dev',
            '',
            'The page is src/App.tsx. What else the family does: https://akiramisawa.github.io/ex-grid/',
            '',
        ].join('\n'));
        return 0;
    } catch (error) { // oxlint-disable-line ex-grid/no-catch -- a refusal is worded for the person at the terminal, and anything else is rethrown
        if (error instanceof StarterRefusal) {
            process.stderr.write(`${error.message}\n`);
            return 1;
        }
        throw error;
    }
}

process.exitCode = run(process.argv.slice(2));
