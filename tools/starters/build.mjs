// Builds the React Starter's command (ADR-0550), run from starters/create: esbuild bundles src/index.ts into
// dist/index.js, one ES module for Node that keeps its first line, the interpreter's. It has no dependency to leave
// outside and no public surface for API Extractor to hold: what it promises is its command line and the files it
// writes, which its tests and tools/starters/check-react.mjs hold.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const packageDir = process.cwd();
fs.rmSync(path.join(packageDir, 'dist'), { recursive: true, force: true });
await build({
    entryPoints: [path.join(packageDir, 'src/index.ts')],
    outfile: path.join(packageDir, 'dist/index.js'),
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node22',
    logLevel: 'warning',
});
const script = path.join(packageDir, 'dist/index.js');
if (!fs.readFileSync(script, 'utf8').startsWith('#!/usr/bin/env node\n')) {
    throw new Error(`${script} does not begin with the interpreter's line, so npm could not run it as a command.`);
}
fs.chmodSync(script, 0o755);
