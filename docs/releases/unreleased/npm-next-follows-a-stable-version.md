Product: ExGrid
Kind: Fixed
Docs: getting-started/react#install
ADR: 0042

npm's `next` tag now moves to a stable version when nothing newer is tagged, so `npm install @ex-grid/react@next`
never takes a release candidate older than `latest`, for every package of the family on npm. After 0.5.0 it still named 0.5.0-rc.2.
