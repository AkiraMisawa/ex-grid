Product: ExSheet
Kind: Fixed
Docs: security#what-meets-the-policy--and-what-does-not
ADR: 0590

A Sheet now runs under a Content Security Policy with `style-src 'self'`: its grid, Formula Bar, tabs and toolbar write
their styles through the browser's style objects, as ExGrid's do. The toolbar still writes its icons as markup, so a
page that asks for Trusted Types refuses them.
