// Moves the Starter's npm templates onto the versions the workspace builds with (ADR-0550, ADR-0530).
//
//   node tools/starters/sync-versions.mjs
//
// A template names each version exactly, and a version moved in the workspace and not in a template fails the
// Starter's test (starters/create/test/scaffold.test.ts), which holds each to the workspace's: the root manifest's
// devDependencies, and the React docs host's for Vite. The bot moves the workspace's pins and does not read the
// templates, which are not workspace members and have no lock, so a person takes a bot's pull request that moves
// one of them, runs this, and pushes what it wrote to the bot's branch. It writes nothing else: the family's own
// `@ex-grid/*` entries and `@vitejs/plugin-react`, which the workspace does not build with (the bot moves that one
// across the templates, from its own entry in .github/dependabot.yml), stay as they are.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const workspace = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const TEMPLATES = ['template', 'template-mantine', 'template-mui'].map(name => path.join('starters/create', name, 'package.json'));
const KEPT = (/** @type {string} */ name) => name.startsWith('@ex-grid/') || name === '@vitejs/plugin-react';

/** A manifest's file as a plain object. @param {string} file @returns {Record<string, unknown>} */
function manifest(file) {
    const value = JSON.parse(fs.readFileSync(path.join(workspace, file), 'utf8'));
    if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error(`${file} is not an object.`);
    return Object.fromEntries(Object.entries(value));
}

/** The versions a manifest names in `section`, by package. @param {string} file @param {string} section @returns {Map<string, string>} */
function versions(file, section) {
    const found = manifest(file)[section];
    if (typeof found !== 'object' || found === null || Array.isArray(found)) throw new Error(`${file} has no ${section}.`);
    const named = new Map();
    for (const [name, version] of Object.entries(found)) {
        if (typeof version !== 'string') throw new Error(`${file}: ${name} is not a version.`);
        named.set(name, version);
    }
    return named;
}

const root = versions('package.json', 'devDependencies');
const docsHost = versions('samples/ExGrid.Docs.React/package.json', 'devDependencies');

/** The version the workspace builds `name` with. @param {string} name @returns {string} */
function held(name) {
    const version = name === 'vite' ? docsHost.get('vite') : root.get(name);
    if (version === undefined) throw new Error(`The workspace builds with no ${name}, which a template names: the template or the workspace is wrong, and this does not guess.`);
    return version;
}

let moved = 0;
for (const file of TEMPLATES) {
    const text = fs.readFileSync(path.join(workspace, file), 'utf8');
    const template = manifest(file);
    for (const section of ['dependencies', 'devDependencies']) {
        const names = versions(file, section);
        const sectionOf = template[section];
        if (typeof sectionOf !== 'object' || sectionOf === null) throw new Error(`${file} has no ${section}.`);
        for (const [name, version] of names) {
            if (KEPT(name)) continue;
            const wanted = held(name);
            if (wanted === version) continue;
            Reflect.set(sectionOf, name, wanted);
            console.log(`${file}: ${name} ${version} -> ${wanted}`);
            moved += 1;
        }
    }
    const written = `${JSON.stringify(template, null, 2)}\n`;
    if (written !== text) fs.writeFileSync(path.join(workspace, file), written);
}
console.log(moved === 0 ? 'The templates already stand on the workspace.' : `${moved} version${moved === 1 ? '' : 's'} moved. Commit them with the pull request.`);
