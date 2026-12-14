Product: ExGrid
Kind: Fixed
Docs: security#a-strict-content-security-policy
ADR: 0590

The grid now runs under a Content Security Policy with `style-src 'self'`, on React and on both Blazor hosts. Before,
the browser refused every style the grid wrote as an attribute, more than a hundred on one page, so its rows had no
height and its header cells stood on top of each other. Every style the grid computes is now written through the
browser's style objects, and its appearance and Reference Text sheets are adopted by the document instead of written
into a `<style>` element. React pages can also ask for Trusted Types. A test or script that read a grid element's
`style` attribute now reads the browser's spelling of it (`0px`, not `0`); the spacer carries its height in
`--ex-spacer-height` too, with every digit.
