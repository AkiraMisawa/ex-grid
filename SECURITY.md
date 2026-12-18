# Security

The Ex family is a set of UI components and data packages, published to NuGet and to npm under
`@ex-grid`. They run inside your application, in the browser or on your server, with your
application's data. This page says how to report a vulnerability, which versions take a fix, and
what the packages do and do not do that a security review usually asks.

## Reporting a vulnerability

**Report it privately, not in a public issue.** Use GitHub's private report:
[Report a vulnerability](https://github.com/AkiraMisawa/ex-grid/security/advisories/new), which is
also under the repository's **Security** tab. Only the maintainer sees it. Without a GitHub account,
write to [security@ex-grid.com](mailto:security@ex-grid.com), which reaches the maintainer alone.

Say which package and version, what an attacker can do, and the smallest input or page that shows
it. A report that a dependency has an advisory is welcome there too, with the path by which the
vulnerable code is reached.

The project has one maintainer and no service level. You will get an answer, a fix is published as
a new version with a GitHub security advisory that credits you unless you ask otherwise, and the
advisory is not made public before the fixed version is.

## Which versions take a fix

| Version | Takes a security fix |
|---|---|
| The latest version without a suffix (npm's `latest`, NuGet's latest stable) | Yes, as a patch version |
| The release candidates and betas of the next version | Yes, in the next one published |
| Older versions | No. Upgrade to the latest |

The family is `0.x`: a minor version may break the API, and its Release Notes say where
([ADR-0200](docs/adr/0200-the-first-stable-version-is-0-1-0-and-carries-the-whole-family.md)). Every
package ships at one version and depends on exactly that version of the others, so upgrade them
together.

## What a review usually asks

- **Where the packages come from.** Every version is published by this repository's
  [`release.yml`](.github/workflows/release.yml) from a tag, through Trusted Publishing on nuget.org
  and on npmjs.com: no long-lived key is stored, and each npm version carries its provenance
  ([ADR-0042](docs/adr/0042-prereleases-ship-before-sign-off-and-only-a-stable-version-waits-for-it.md)).
- **What they depend on.** The npm packages of the products depend only on each other; React, and
  Mantine or MUI under their Wrappers, are peers your application installs. The NuGet packages
  depend on each other and on ASP.NET Core's components; the MudBlazor Wrappers on MudBlazor, and
  `ExGrid.Data.Arrow` on Apache Arrow. Each package's page on its registry lists them exactly.
- **What they send.** Nothing. No package makes a network request of its own, collects telemetry or
  reads a licence key. A source your application writes fetches what your application tells it to,
  and the data a grid shows stays where your application put it.
- **What they hold.** The grid does not hold your data, sort it or filter it: your application does,
  and the grid displays what it is handed
  ([ADR-0001](docs/adr/0001-consumer-pushes-the-window-grid-does-not-fetch.md)).
- **Text from your data is written as text.** A cell's value reaches the page as text, never as
  markup, and a chart escapes every label it writes into its SVG. A Template Column or a Chrome your
  application supplies renders what your application wrote, and is yours to review.
- **They run under a strict Content Security Policy.** The grid, the sheet, the pivot, the chart and
  the board write no inline style and no inline script, so `style-src 'self'` and `script-src 'self'`
  hold; a Blazor page adds what Blazor itself needs. A chart and the sheet's toolbar still write markup
  as a string, so Trusted Types refuses them. The Docs Site's
  [Security](https://ex-grid.com/security) page gives the policy and what each Wrapper's
  design system adds
  ([ADR-0590](docs/adr/0590-the-familys-scripts-write-every-style-through-the-cssom-so-a-content-security-policy-refuses-none.md)).
- **What is copied or exported is your data as it is.** No package rewrites a cell that begins with
  `=`, `+`, `-` or `@` when it is copied or written to a file, because changing it would change the
  data. If your users open exports in a spreadsheet and the data comes from people you do not trust,
  neutralise such cells in your own source before the grid is handed them, or in a copy your
  application answers itself (`copyAnswer`, `CopyAnswer`). A chart's CSV does it when asked:
  `sanitizeFormulas` (`SanitizeFormulas` in Blazor) writes such a field after a single quote, off unless
  set, as AG Grid's option of that name is
  ([ADR-0591](docs/adr/0591-what-is-copied-or-exported-is-the-data-as-it-is-and-a-formula-in-it-is-the-consumers-to-neutralise.md)).
