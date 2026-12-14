Product: ExPivot
Kind: Fixed
Docs: security#what-meets-the-policy--and-what-does-not
ADR: 0590

A pivot now runs under a Content Security Policy with `style-src 'self'`, Trusted Types included: its grid, field list
and details write their styles through the browser's style objects, as ExGrid's do.
