// Written by tools/assets/minify.mjs (ADR-0123): do not edit. Edit dotnet/src/ExPivot/Assets/ and run it
// again, and commit what it writes. test/shipped-stylesheet.test.ts checks it against the source.

/** The name of the stylesheet the pivot draws against, by which its notice rules find the notice. */
export const stylesheetName = 'ex-pivot.css';

/** The SHA-256 of that stylesheet's source: the stamp its own notice rule hides the notice for. */
export const stylesheetStamp = '8e2f2e1a176241649cdaec45d4ec65178057208fc21d85ccd407b1bef3650473';
