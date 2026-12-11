// The MCP servers, taken as a client takes them (ADR-0540 sections 5 to 7; ADR-0042): the check of the two
// packages that are programs, @ex-grid/mcp and ExGrid.Mcp, as tools/npm-package/check.mjs and
// dotnet/tests/ExGrid.PackageSmoke/check.sh are of the libraries.
//
//   node tools/mcp-package/check.mjs [version]     (from the repository's root, after npm ci, with dotnet on PATH)
//
// 1. It writes the documentation both carry, packages/mcp/docs.json, with the Docs tool. EXGRID_DOCS_REF names
//    the tag a release builds from (v1.2.3), and the text then says that version; without it the text says a
//    local build.
// 2. It builds and packs @ex-grid/mcp and packs ExGrid.Mcp, at the version, and reads each back: the files it
//    holds, the version it says, and that it declares no dependency.
// 3. It starts each from its packed file as a client would, `exgrid-mcp` of the installed tarball and
//    `dnx ExGrid.Mcp@<version>`, and speaks to each in the protocol's current revision, through the official
//    client, and in the handshake of the revisions before it, in JSON lines of its own.
// 4. It holds what each lists to tests/cases/mcp/tools.json, then calls every tool over all of the
//    documentation (every group, every page, every section, a search for every page's title) and fails on any
//    difference between the two servers' answers.
//
// The version defaults to a throwaway 0.0.0-smoke.<time>. The two files are left in tools/mcp-package/.packed,
// which is what the release publishes: the files this script tested.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { packPrograms, tarballName, workspace } from '../npm-package/pack.mjs';

const version = process.argv[2] === undefined ? `0.0.0-smoke.${Date.now()}` : process.argv[2];
const ref = process.env.EXGRID_DOCS_REF;
const out = path.join(workspace, 'tools/mcp-package/.packed');
const dotnet = path.join(workspace, 'dotnet');
const shell = process.platform === 'win32';
const failures = [];
const refuse = message => failures.push(message);
const run = (command, args, cwd) => execFileSync(command, args, { cwd, stdio: ['ignore', 'inherit', 'inherit'], shell });
const stop = () => {
    if (failures.length > 0) {
        failures.slice(0, 20).forEach(message => console.error(`mcp package check: ${message}`));
        if (failures.length > 20) console.error(`mcp package check: and ${failures.length - 20} more.`);
        process.exit(1);
    }
};

console.log('== the documentation both carry');
const bundle = path.join(workspace, 'packages/mcp/docs.json');
fs.rmSync(bundle, { force: true });
run('dotnet', [
    'run', '--project', 'samples/ExGrid.Docs.Markdown/ExGrid.Docs.Markdown.csproj', '-c', 'Release',
    ...(ref === undefined ? [] : [`-p:DocsVersion=${version}`, `-p:DocsRef=${ref}`]),
    '--', '--bundle', bundle,
], dotnet);
const docs = JSON.parse(fs.readFileSync(bundle, 'utf8'));
if (ref !== undefined && docs.asOf !== `version ${version}` && docs.asOf !== `version ${version}, a prerelease`) {
    refuse(`the documentation says it is of ${docs.asOf}, where the tag ${ref} publishes version ${version}.`);
}
stop();

console.log(`== pack ${version}`);
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
run('npm', ['run', 'build', '-w', 'packages/mcp'], workspace);
const [packed] = packPrograms(version, out);
if (packed === undefined || packed.name !== '@ex-grid/mcp') throw new Error('The workspace publishes no program named @ex-grid/mcp.');
run('dotnet', ['pack', 'src/ExGrid.Mcp', '-c', 'Release', '-o', out, `-p:Version=${version}`, '--nologo'], dotnet);
const nupkg = path.join(out, `ExGrid.Mcp.${version}.nupkg`);
const holds = fs.readdirSync(out).toSorted();
const expected = [path.basename(nupkg), tarballName('@ex-grid/mcp', version)].toSorted();
if (holds.join('\n') !== expected.join('\n')) refuse(`${out} holds ${holds.join(', ')}, where it should hold exactly ${expected.join(', ')}.`);
console.log(holds.map(file => `   ${file}`).join('\n'));
stop();

console.log('== what each package holds');
const unpacked = fs.mkdtempSync(path.join(os.tmpdir(), 'ex-grid-mcp-unpacked-'));
{
    const entries = execFileSync('tar', ['-tzf', packed.tarball], { encoding: 'utf8' }).split('\n').filter(line => line !== '').toSorted();
    const files = ['package/LICENSE', 'package/README.md', 'package/dist/index.js', 'package/docs.json', 'package/package.json'];
    if (entries.join('\n') !== files.join('\n')) refuse(`@ex-grid/mcp holds ${entries.join(', ')}, where it should hold exactly ${files.join(', ')}.`);
    execFileSync('tar', ['-xzf', packed.tarball, '-C', unpacked]);
    const text = fs.readFileSync(path.join(unpacked, 'package/package.json'), 'utf8');
    const manifest = JSON.parse(text);
    if (manifest.version !== version) refuse(`@ex-grid/mcp says version ${manifest.version}.`);
    if (text.includes('0.0.0-dev')) refuse("@ex-grid/mcp's manifest still names 0.0.0-dev.");
    if (manifest.license !== 'MIT') refuse('@ex-grid/mcp does not declare MIT.');
    if (manifest.scripts !== undefined) refuse('@ex-grid/mcp carries scripts.');
    for (const kind of ['dependencies', 'peerDependencies', 'optionalDependencies', 'bundleDependencies']) {
        if (manifest[kind] !== undefined) refuse(`@ex-grid/mcp declares ${kind}, where it bundles what it uses and declares none (ADR-0540).`);
    }
    if (JSON.stringify(manifest.bin) !== JSON.stringify({ 'exgrid-mcp': 'dist/index.js' })) refuse(`@ex-grid/mcp's bin is ${JSON.stringify(manifest.bin)}.`);
    const program = fs.readFileSync(path.join(unpacked, 'package/dist/index.js'), 'utf8');
    if (!program.startsWith('#!/usr/bin/env node\n')) refuse("@ex-grid/mcp's program does not begin with the line that has Node run it.");
    // Everything it imports is Node's own: a module of a package would be a dependency it does not declare. A
    // require esbuild left for a module it did not bundle is written __require; a bare require( in the file is
    // text of a library's, the code its validator would write out, and loads nothing.
    const statements = /^\s*(?:import|export)\b[^'";]*?\bfrom\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]\s*\)|\b__require\(\s*['"]([^'"]+)['"]\s*\)/gm;
    const builtins = new Set((await import('node:module')).builtinModules);
    for (const specifier of new Set([...program.matchAll(statements)].map(match => match.slice(1).find(group => group !== undefined)))) {
        if (!specifier.startsWith('node:') && !builtins.has(specifier)) refuse(`@ex-grid/mcp's program imports ${specifier}, which is not Node's own and which it does not carry.`);
    }
    if (!fs.readFileSync(path.join(unpacked, 'package/docs.json')).equals(fs.readFileSync(bundle))) refuse("@ex-grid/mcp's docs.json is not the documentation just written.");
}
{
    const dir = path.join(unpacked, 'nupkg');
    fs.mkdirSync(dir);
    execFileSync('unzip', ['-q', nupkg, '-d', dir]);
    const nuspec = fs.readFileSync(path.join(dir, 'ExGrid.Mcp.nuspec'), 'utf8');
    if (!nuspec.includes(`<version>${version}</version>`)) refuse('ExGrid.Mcp.nuspec does not say the version.');
    if (!nuspec.includes('<license type="expression">MIT</license>')) refuse('ExGrid.Mcp does not declare MIT.');
    for (const type of ['DotnetTool', 'McpServer']) {
        if (!nuspec.includes(`<packageType name="${type}" />`)) refuse(`ExGrid.Mcp is not packed as a ${type}.`);
    }
    if (nuspec.includes('<dependency ')) refuse('ExGrid.Mcp declares a dependency, where a tool carries what it uses.');
    for (const file of ['README.md', '.mcp/server.json', 'tools/net10.0/any/ExGrid.Mcp.dll', 'tools/net10.0/any/DotnetToolSettings.xml']) {
        if (!fs.existsSync(path.join(dir, file))) refuse(`ExGrid.Mcp holds no ${file}.`);
    }
    const server = JSON.parse(fs.readFileSync(path.join(dir, '.mcp/server.json'), 'utf8'));
    const [entry] = server.packages;
    if (server.version !== version || entry.version !== version) refuse(`ExGrid.Mcp's .mcp/server.json says ${server.version} and ${entry.version}, not ${version}.`);
    if (entry.registryType !== 'nuget' || entry.identifier !== 'ExGrid.Mcp' || entry.transport.type !== 'stdio') refuse("ExGrid.Mcp's .mcp/server.json does not name the package on nuget, over stdio.");
    const settings = fs.readFileSync(path.join(dir, 'tools/net10.0/any/DotnetToolSettings.xml'), 'utf8');
    if (!settings.includes('Name="exgrid-mcp"')) refuse("ExGrid.Mcp's command is not exgrid-mcp.");
    const runtime = JSON.parse(fs.readFileSync(path.join(dir, 'tools/net10.0/any/ExGrid.Mcp.runtimeconfig.json'), 'utf8'));
    if (runtime.runtimeOptions.rollForward !== 'Major') refuse('ExGrid.Mcp does not roll forward to a newer runtime (ADR-0022).');
    if (runtime.runtimeOptions.framework?.name !== 'Microsoft.NETCore.App') refuse('ExGrid.Mcp asks for a framework other than the runtime itself.');
}
fs.rmSync(unpacked, { recursive: true, force: true });
stop();

console.log('== each server, started as a client starts it');
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ex-grid-mcp-client-'));
fs.writeFileSync(path.join(home, 'package.json'), `${JSON.stringify({ name: 'ex-grid-mcp-client', private: true, dependencies: { '@ex-grid/mcp': `file:${packed.tarball}` } }, null, 2)}\n`);
run('npm', ['install', '--no-audit', '--no-fund', '--ignore-scripts', '--loglevel', 'error'], home);
const installed = fs.readdirSync(path.join(home, 'node_modules')).filter(name => !name.startsWith('.'));
if (installed.join(',') !== '@ex-grid' || fs.readdirSync(path.join(home, 'node_modules/@ex-grid')).join(',') !== 'mcp') {
    refuse(`installing @ex-grid/mcp brought ${installed.join(', ')} with it, where it brings nothing.`);
}
// A cache of its own for NuGet, so that the tool run is the file just packed and never one an earlier run left.
const env = { ...process.env, NUGET_PACKAGES: path.join(home, 'nuget-packages'), DOTNET_NOLOGO: '1', DOTNET_CLI_TELEMETRY_OPTOUT: '1' };
const servers = [
    { name: '@ex-grid/mcp', command: path.join(home, 'node_modules/.bin/exgrid-mcp'), args: [], cwd: home },
    { name: 'ExGrid.Mcp', command: 'dnx', args: [`ExGrid.Mcp@${version}`, '--source', out, '--yes'], cwd: home },
];

// One answer of a call, as the protocol writes it: an error is absent where it is false.
const answerOf = result => ({ text: result.content, refused: result.isError === true });
// A value with its objects' keys in order, so that two that say the same are the same text.
const ordered = value => (Array.isArray(value)
    ? value.map(ordered)
    : value !== null && typeof value === 'object'
        ? Object.fromEntries(Object.keys(value).toSorted().map(key => [key, ordered(value[key])]))
        : value);
const same = (a, b) => JSON.stringify(ordered(a)) === JSON.stringify(ordered(b));

// Every call the two are compared on: all of the documentation, and what each tool refuses.
const calls = [{ name: 'list_pages', arguments: {} }];
for (const group of docs.groups) calls.push({ name: 'list_pages', arguments: { product: group } });
docs.pages.forEach((page, at) => {
    calls.push({ name: 'read_page', arguments: { page: page.name } });
    calls.push({ name: 'search_docs', arguments: { query: page.title, limit: at % 50 + 1 } });
    if (!page.type) calls.push({ name: 'search_docs', arguments: { query: page.title, product: docs.groups[page.group] } });
});
for (const [page, , , , , anchor] of docs.sections) {
    if (anchor !== '') calls.push({ name: 'read_page', arguments: { page: docs.pages[page].name, section: anchor } });
}
for (const query of ['paste refuses', 'CopyAnswer', 'pinned columns', 'settled mark playwright', 'GridColumn editable', 'the', '####', 'zzzzqq']) {
    calls.push({ name: 'search_docs', arguments: { query } });
}
calls.push(
    { name: 'read_page', arguments: { page: 'no/such' } },
    { name: 'read_page', arguments: { page: 'ExGrid/Clipboard#copy' } },
    { name: 'read_page', arguments: { page: 'exgrid/clipboard', section: 'no-such' } },
    { name: 'read_page', arguments: {} },
    { name: 'read_page', arguments: { page: 7 } },
    { name: 'search_docs', arguments: { query: 'paste', limit: 0 } },
    { name: 'search_docs', arguments: { query: 'paste', limit: '3' } },
    { name: 'search_docs', arguments: { query: 'paste', product: 'ExTable' } },
    { name: 'list_pages', arguments: { group: 'ExGrid' } },
    { name: 'list_pages', arguments: { product: null } },
);

// The revision that has no handshake and keeps no session, the first of the protocol's current line (ADR-0540).
const stateless = '2026-07-28';

// That revision, through the official client.
async function current(server) {
    // Pinned: the client speaks this revision or fails, where it would otherwise open with the handshake of the
    // ones before, which is spoken below.
    const client = new Client({ name: 'ex-grid-mcp-check', version: '0' }, { versionNegotiation: { mode: { pin: stateless } } });
    await client.connect(new StdioClientTransport({ command: server.command, args: server.args, cwd: server.cwd, env, stderr: 'inherit' }));
    const said = {
        revision: client.getNegotiatedProtocolVersion(),
        info: client.getServerVersion(),
        instructions: client.getInstructions(),
        tools: (await client.listTools()).tools,
        answers: [],
    };
    for (const call of calls) said.answers.push(answerOf(await client.callTool(call)));
    await client.close();
    return said;
}

// The handshake of the revisions before it, in JSON lines: initialize, the note that it arrived, then requests.
async function earlier(server, revision) {
    const child = spawn(server.command, server.args, { cwd: server.cwd, env, stdio: ['pipe', 'pipe', 'inherit'], shell });
    const waiting = new Map();
    let buffer = '';
    let closed = false;
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', chunk => {
        buffer += chunk;
        for (let at = buffer.indexOf('\n'); at >= 0; at = buffer.indexOf('\n')) {
            const line = buffer.slice(0, at);
            buffer = buffer.slice(at + 1);
            if (line.trim() === '') continue;
            let message;
            try {
                message = JSON.parse(line);
            } catch {
                refuse(`${server.name} wrote a line to standard output that is not a message of the protocol: ${line.slice(0, 200)}`);
                continue;
            }
            waiting.get(message.id)?.(message);
            waiting.delete(message.id);
        }
    });
    child.on('close', () => {
        closed = true;
        for (const answer of waiting.values()) answer({ error: { message: 'the server closed before it answered' } });
    });
    let id = 0;
    const ask = (method, params) => new Promise(resolve => {
        if (closed) {
            resolve({ error: { message: 'the server has closed' } });
            return;
        }
        id += 1;
        waiting.set(id, resolve);
        child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });
    const opened = await ask('initialize', { protocolVersion: revision, capabilities: {}, clientInfo: { name: 'ex-grid-mcp-check', version: '0' } });
    if (opened.result === undefined) {
        child.kill();
        throw new Error(`${server.name} did not answer the handshake of ${revision}: ${JSON.stringify(opened.error)}`);
    }
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
    const said = {
        revision: opened.result.protocolVersion,
        info: opened.result.serverInfo,
        instructions: opened.result.instructions,
        tools: (await ask('tools/list', {})).result?.tools,
        answers: [],
    };
    for (const call of calls.filter((_, at) => at % 40 === 0 || at >= calls.length - 10)) {
        const answered = await ask('tools/call', call);
        said.answers.push(answered.result === undefined ? { error: answered.error } : answerOf(answered.result));
    }
    const unknown = await ask('tools/call', { name: 'write_page', arguments: {} });
    said.unknown = unknown.error;
    child.stdin.end();
    await new Promise(resolve => { if (closed) resolve(); else child.on('close', resolve); });
    return said;
}

const listed = JSON.parse(fs.readFileSync(path.join(workspace, 'tests/cases/mcp/tools.json'), 'utf8')).tools;
const compare = (how, [ours, theirs]) => {
    for (const [server, said] of [[servers[0], ours], [servers[1], theirs]]) {
        if (!same(said.info, { name: 'exgrid-docs', title: 'ExGrid documentation', version })) refuse(`${server.name} says it is ${JSON.stringify(said.info)} (${how}).`);
        if (!same(said.tools, listed)) refuse(`${server.name} does not list the tools as tests/cases/mcp/tools.json writes them (${how}).`);
        if (typeof said.instructions !== 'string' || !said.instructions.includes(`as of ${docs.asOf}.`)) refuse(`${server.name}'s instructions do not say the documentation is of ${docs.asOf} (${how}).`);
    }
    if (ours.revision !== theirs.revision) refuse(`the two spoke different revisions, ${ours.revision} and ${theirs.revision} (${how}).`);
    if (ours.instructions !== theirs.instructions) refuse(`the two give different instructions (${how}).`);
    if (ours.answers.length !== theirs.answers.length) refuse(`the two answered ${ours.answers.length} and ${theirs.answers.length} calls (${how}).`);
    let differ = 0;
    ours.answers.forEach((answer, at) => {
        if (!same(answer, theirs.answers[at])) {
            differ += 1;
            if (differ <= 5) {
                // From a little before the first character that differs, which in a long answer is far from its start.
                const [a, b] = [JSON.stringify(ordered(answer)), JSON.stringify(ordered(theirs.answers[at]))];
                let from = 0;
                while (from < a.length && a[from] === b[from]) from += 1;
                from = Math.max(0, from - 60);
                refuse(`the two answer a call differently (${how}), from character ${from} of the answer: ${servers[0].name} says ${a.slice(from, from + 160)} and ${servers[1].name} says ${b.slice(from, from + 160)}`);
            }
        }
    });
    if (differ > 5) refuse(`and ${differ - 5} more calls are answered differently (${how}).`);
    if (!same(ours.unknown, theirs.unknown)) refuse(`the two refuse a tool neither has differently (${how}): ${JSON.stringify(ours.unknown)} and ${JSON.stringify(theirs.unknown)}`);
    console.log(`   ${how}: revision ${ours.revision}, ${ours.answers.length} calls, ${ours.answers.filter(answer => answer.refused).length} of them refused, the same from both`);
};

const now = [];
for (const server of servers) now.push(await current(server));
compare('the current revision', now);
if (now[0].revision !== stateless) refuse(`the official client and the servers spoke ${now[0].revision}, which is not the current revision.`);
// Nothing may be cut, and nothing over the bound may be answered as a part: every answer of a page is the page whole or says its size.
docs.pages.forEach((page, at) => {
    const answer = now[0].answers[calls.findIndex(call => call.name === 'read_page' && call.arguments.page === page.name && call.arguments.section === undefined)];
    const text = answer.text[0].text;
    if (answer.refused || (page.text.length <= docs.bound ? text !== page.text : !text.includes(`This page is ${page.text.length} characters`))) {
        refuse(`the page ${page.name} (${at}) is not answered whole or as its outline.`);
    }
});
for (const revision of ['2025-06-18', '2024-11-05']) {
    const before = [];
    for (const server of servers) before.push(await earlier(server, revision));
    compare(`the handshake of ${revision}`, before);
    if (before[0].revision !== revision) refuse(`asked for ${revision}, the servers spoke ${before[0].revision}.`);
}

if (process.env.EXGRID_KEEP_CONSUMER === undefined) {
    fs.rmSync(home, { recursive: true, force: true });
} else {
    console.log(`   the client's folder is kept at ${home}`);
}
stop();
console.log(`mcp package check: ${version} passed`);
