import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { chromes, isChrome, scaffold, StarterRefusal, type StarterChrome } from '../src/scaffold.js';

const home = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const workspace = path.resolve(home, '..', '..');
const readJson = (file: string): unknown => JSON.parse(fs.readFileSync(file, 'utf8'));

function record(value: unknown, what: string): Record<string, unknown> {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error(`${what} is not an object.`);
    return value as Record<string, unknown>; // oxlint-disable-line typescript/no-unsafe-type-assertion -- narrowed above to a plain object
}

let scratch: string;
beforeEach(() => {
    scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'ex-grid-starter-test-'));
});
afterEach(() => {
    fs.rmSync(scratch, { recursive: true, force: true });
});

const write = (chrome: StarterChrome, name = 'my-app') => scaffold({ templates: home, directory: path.join(scratch, name), chrome, version: '1.2.3-rc.1' });
const manifestOf = (name = 'my-app') => record(readJson(path.join(scratch, name, 'package.json')), 'the manifest');
const read = (name: string, file: string) => fs.readFileSync(path.join(scratch, name, file), 'utf8');
const templateManifest = (template: string) => record(readJson(path.join(home, template, 'package.json')), 'the template manifest');

describe('ADR-0550: what the React Starter writes', () => {
    test.each(chromes)('under %s, the application is named for its directory and takes the family at exactly the Starter\'s version', chrome => {
        const result = write(chrome);

        expect(result.name).toBe('my-app');
        const manifest = manifestOf();
        expect(manifest['name']).toBe('my-app');
        const family = Object.entries(record(manifest['dependencies'], 'dependencies')).filter(([name]) => name.startsWith('@ex-grid/'));
        const wrapper = chrome === 'builtin' ? [] : [`@ex-grid/${chrome}`];
        expect(family.map(([name]) => name).toSorted()).toEqual(['@ex-grid/core', '@ex-grid/react', ...wrapper].toSorted());
        expect(family.map(([, range]) => range)).toEqual(family.map(() => '1.2.3-rc.1'));
        expect(fs.readFileSync(path.join(scratch, 'my-app', 'package.json'), 'utf8')).not.toContain('0.0.0-dev');
    });

    test.each(chromes)('under %s, it lists every file it wrote, and .gitignore under its own name', chrome => {
        const result = write(chrome);

        const onDisk = fs.readdirSync(path.join(scratch, 'my-app'), { recursive: true, withFileTypes: true })
            .filter(entry => entry.isFile())
            .map(entry => path.relative(path.join(scratch, 'my-app'), path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
            .toSorted();
        expect([...result.files].toSorted()).toEqual(onDisk);
        expect(onDisk).toEqual(['.gitignore', 'README.md', 'index.html', 'package.json', 'src/App.tsx', 'src/app.css', 'src/main.tsx', 'src/trades.ts', 'tsconfig.json', 'vite.config.ts']);
    });

    test('a Wrapper\'s page and starting module replace the built-in Chrome\'s, and the rows are the same file', () => {
        write('builtin', 'plain');
        write('mantine', 'mantine');
        write('mui', 'mui');
        expect(read('mantine', 'src/main.tsx')).toContain("import '@ex-grid/mantine/styles.css';");
        expect(read('mantine', 'src/App.tsx')).toContain('<MantineExGrid ');
        expect(read('mui', 'src/main.tsx')).toContain("import '@ex-grid/mui/styles.css';");
        expect(read('mui', 'src/main.tsx')).toContain('cssVariables: true');
        expect(read('mui', 'src/App.tsx')).toContain('<MuiExGrid ');
        expect(read('plain', 'src/App.tsx')).toContain('<ExGrid ');
        for (const name of ['mantine', 'mui']) {
            expect(read(name, 'src/trades.ts')).toBe(read('plain', 'src/trades.ts'));
            expect(read(name, 'vite.config.ts')).toBe(read('plain', 'vite.config.ts'));
        }
    });

    test('an empty directory is written into', () => {
        fs.mkdirSync(path.join(scratch, 'my-app'));

        expect(write('builtin').files).toContain('package.json');
    });
});

describe('ADR-0550: what the React Starter refuses, writing nothing', () => {
    test('a directory that holds something, named with what it holds', () => {
        fs.mkdirSync(path.join(scratch, 'my-app'));
        fs.writeFileSync(path.join(scratch, 'my-app', 'notes.txt'), 'mine');

        expect(() => write('builtin')).toThrow(StarterRefusal);
        expect(() => write('builtin')).toThrow(/is not empty \(it holds 'notes\.txt'\)/);
        expect(fs.readdirSync(path.join(scratch, 'my-app'))).toEqual(['notes.txt']);
    });

    test('a file where the directory would be', () => {
        fs.writeFileSync(path.join(scratch, 'my-app'), 'mine');

        expect(() => write('builtin')).toThrow(/is a file/);
    });

    test.each(['My-App', '_app', 'my app', '.app'])('the directory name %j, which npm would not take as a package\'s', name => {
        expect(() => write('builtin', name)).toThrow(StarterRefusal);
        expect(fs.existsSync(path.join(scratch, name))).toBe(false);
    });

    test('a Starter that was never packed, whose version no registry holds', () => {
        expect(() => scaffold({ templates: home, directory: path.join(scratch, 'my-app'), chrome: 'builtin', version: '0.0.0-dev' })).toThrow(/was not packed/);
        expect(fs.existsSync(path.join(scratch, 'my-app'))).toBe(false);
    });

    test('a Chrome it does not know is told apart before anything is written', () => {
        expect(isChrome('mantine')).toBe(true);
        expect(isChrome('mudblazor')).toBe(false);
    });
});

describe('ADR-0550: the templates stand on what the workspace builds with', () => {
    // The Starter writes exact versions, so the application a person gets is the one the check built and opened. They
    // are the workspace's own: a version moved at the root and not here would leave the Starter on one nothing tests.
    const root = record(record(readJson(path.join(workspace, 'package.json')), 'the root manifest')['devDependencies'], 'devDependencies');
    const docsHost = record(record(readJson(path.join(workspace, 'samples/ExGrid.Docs.React/package.json')), "the React docs host's manifest")['devDependencies'], 'devDependencies');
    // The one the workspace does not build with: its hosts leave React's refresh out. The Starter's check, which
    // builds each application and opens it, is what holds it.
    const starterOnly = new Set(['@vitejs/plugin-react']);

    test.each(['template', 'template-mantine', 'template-mui'])('%s/package.json names each version exactly, and the workspace\'s', template => {
        const manifest = templateManifest(template);
        const all = { ...record(manifest['dependencies'], 'dependencies'), ...record(manifest['devDependencies'], 'devDependencies') };
        const held = Object.fromEntries(Object.keys(all).map(name => [
            name,
            name.startsWith('@ex-grid/') ? '0.0.0-dev' : starterOnly.has(name) ? all[name] : name === 'vite' ? docsHost['vite'] : root[name],
        ]));

        expect(all, 'A version moved in the workspace is moved in the templates by `node tools/starters/sync-versions.mjs` (ADR-0530)').toEqual(held);
        expect(all['@vitejs/plugin-react']).toMatch(/^\d+\.\d+\.\d+$/);
    });

    test('the three manifests differ only in what a Wrapper adds', () => {
        const plain = templateManifest('template');
        for (const [template, added] of [['template-mantine', ['@ex-grid/mantine', '@mantine/core', '@mantine/hooks']], ['template-mui', ['@emotion/react', '@emotion/styled', '@ex-grid/mui', '@mui/material']]] as const) {
            const wrapped = templateManifest(template);
            const dependencies = record(wrapped['dependencies'], 'dependencies');
            expect(Object.keys(dependencies).filter(name => !(name in record(plain['dependencies'], 'dependencies'))).toSorted()).toEqual([...added]);
            expect({ ...wrapped, dependencies: Object.fromEntries(Object.entries(dependencies).filter(([name]) => !added.some(a => a === name))) }).toEqual(plain);
        }
    });
});
