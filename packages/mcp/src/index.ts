// The program `npx @ex-grid/mcp` starts (ADR-0540): a Model Context Protocol server over standard input
// and output that answers from the documentation beside it, docs.json, which is the text of the
// version this package carries. It opens no connection and reads no other file.
import fs from 'node:fs';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { Docs } from './docs';
import { serverOf } from './server';

const manifest: unknown = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
if (typeof manifest !== 'object' || manifest === null || !('version' in manifest) || typeof manifest.version !== 'string') {
    throw new Error('The package\'s manifest names no version.');
}
const version = manifest.version;
const docs = new Docs(fs.readFileSync(new URL('../docs.json', import.meta.url), 'utf8'));

serveStdio(() => serverOf(docs, version));
