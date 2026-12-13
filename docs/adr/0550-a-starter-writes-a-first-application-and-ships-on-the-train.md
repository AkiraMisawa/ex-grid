# A Starter writes a first application, for Blazor and for React, and ships on the train

*Proposed on 2026-12-11 in the project thread "Fix how ex-grid presents itself", after the research of
2026-12-10 on what to develop next found that a reader had no way in but to read Installation and assemble an
application by hand. The user was asked on a decision card how to go on with a `dotnet new` template (the
exchange was in Japanese; it is given here in English) and chose "make the React starter too": one ADR and
one pull request for a `dotnet new` template package, one Blazor application with MudBlazor as an option, and an
`npm create` starter for React. What each Starter writes, how it is checked, where it lives and how it is
published are this ADR's, inside that frame; they are stated in the pull request, and a different answer is a
rewrite of this ADR.*

This amends [ADR-0042](./0042-prereleases-ship-before-sign-off-and-only-a-stable-version-waits-for-it.md) ("The
family ships together": what a tag publishes, and what the package check packs) and
[ADR-0370](./0370-the-whole-family-moves-to-typescript-and-blazor-only-adapts-it.md) section 9 (the layout by
platform gains `starters/` and `dotnet/starters/`).

## Context

A Consumer meets the family through Installation: add the packages, place the stylesheet components or import the
stylesheets, give the grid a source and its columns, and under a Wrapper set the design system up around it. Each
step is on the Docs Site, and each one missed fails in a way that looks like something else:

- a stylesheet linked by a `_content/` path of one's own, or not linked at all, gives a grid that is unstyled, or
  that shows "This page holds another version's stylesheet" after the next upgrade
  ([ADR-0123](./0123-shipped-scripts-and-stylesheets-are-minified-and-each-package-asks-for-the-files-it-was-built-with.md));
- a source or a column list made in the render renders every row again
  ([ADR-0003](./0003-cells-are-plain-markup-by-default-not-components.md));
- a Vite build with its default CSS target rewrites the stylesheet's `light-dark()` defaults into variables nothing
  sets, so the colours resolve to nothing; the repository's own React hosts set `build.cssTarget` for this, and no
  page said so to a Consumer;
- a MUI theme made without CSS variables is refused by the Wrapper, naming the option; a MudBlazor application
  without the providers opens no menu.

Every comparable family gives a reader one command that writes a running application: `npm create vite`,
`dotnet new blazor`, MudBlazor's `dotnet new mudblazor`. The research of 2026-12-10 ranked it with the entry points
the project lacked. An AI agent asked to "start an app with ExGrid" meets the same gap and fills it from memory.

## Decision

### 1. Two Starters, one for each platform

A **Starter** is a package that writes a Consumer's first application, with a grid on its first page, set up as
Installation says. It is not a library: no application depends on it, and nothing it writes refers to it.

| | Blazor | React |
|---|---|---|
| Package | `ExGrid.Templates` on nuget.org | `@ex-grid/create` on npm |
| Command | `dotnet new install ExGrid.Templates`, then `dotnet new exgrid -o MyApp` | `npm create @ex-grid@latest my-app` |
| Writes | a Blazor Web App for .NET 10, interactive on the server on every page, as `dotnet new blazor --interactivity Server --all-interactive --empty` writes it | a Vite application for React and TypeScript |
| Chrome | `--chrome builtin` (the default) or `mudblazor` | `--chrome builtin` (the default), `mantine` or `mui` |
| Source | `dotnet/starters/ExGrid.Templates/` | `starters/create/` |

The page is the Docs Site's first grid, Installation's Example, over 1,000 invented trades, with one sentence on
what to try. Under a Wrapper it is that Wrapper's first grid, with the design system's provider, stylesheet and
script set up as its Installation section says. Nothing else: no second page, no product beyond the grid.

**The Blazor Starter writes a Blazor Web App on the server**, not a standalone WebAssembly application, because a
Web App sends the stylesheet components in the head with the page, and a standalone application stands unstyled for
a moment on its first visit (Installation, "A standalone application's first visit"); and because a circuit is the
render mode every browser test also runs under. A standalone WebAssembly template, and the Auto render mode, are
left for a rewrite of this ADR that a Consumer asks for.

### 2. A Starter asks nothing, and writes exactly what it was told

Neither Starter prompts, installs, starts a repository or opens a browser. The command line is the whole
interface, so a script, a CI job, an AI agent and a person get the same files from the same line (the spine's sixth
rule, turned on a tool: the outcome does not depend on who is typing or when). Each refuses, writes nothing and
says why when the directory exists and holds something, when an option is not one it knows, and, for npm, when the
directory's name cannot be a package's name. `dotnet new`'s own refusals stand for the Blazor Starter.

### 3. It writes the family at exactly its own version, and everything else at the version it was checked with

A Starter is published by the same tag as the family, at the same version
([ADR-0042](./0042-prereleases-ship-before-sign-off-and-only-a-stable-version-waits-for-it.md)), and the
application it writes takes every package of the family at exactly that version: `ExGrid.Templates` 0.5.0 writes
`ExGrid` 0.5.0. The working tree says `0.0.0-dev` (npm) or `0.0.0-family` (the template's project, replaced by a
generated symbol), and only the pack writes the version, as it does for the packages.

The third-party packages an application takes are written exactly too, at the versions the repository builds and
tests with: React, TypeScript, Mantine, MUI and Emotion from the workspace's root, Vite from the React Docs host,
MudBlazor at the demo pages' pin. A range would let the application a person gets differ from the one the check
built. The one package no host of the repository uses, `@vitejs/plugin-react`, is named exactly and held only by the
check that builds and opens each application (section 4). A Starter's tests fail when a template names another
version than the workspace's.

### 4. A Starter is checked as a Consumer takes it, and judged in a browser on its wiring alone

The package checks that already take every package as a Consumer does take the Starters the same way, from the files
a tag would publish, outside the repository:

- **`dotnet/tests/ExGrid.PackageSmoke/check.sh`** packs `ExGrid.Templates` into `.feed` with the sixteen, reads its
  `.nuspec` back (a template package, MIT, a readme, the commit, no dependency, no assembly, a template that writes
  this version), installs it into a template store of its own, writes each Chrome's application into a temporary
  directory, restores it from `.feed` and nuget.org alone, publishes it with warnings as errors, starts it, and opens
  it in Chrome. `.feed` holds 33 files where it held 32.
- **`tools/npm-package/check.mjs`** packs `@ex-grid/create` after the twenty-three, reads its tarball back (exactly its
  command and its templates, no dependency, one command that begins with Node's line), runs its command from the
  tarball for each Chrome, installs each application on the packed tarballs, builds it with its own `npm run build`,
  serves the build with its own `npm run preview`, and opens it in Chrome. It also runs each refusal of section 2
  through the command and reads its exit code and its words.

In Chrome, `tools/starters/probe.mjs` judges only what a Starter adds, which is how an application is put together
around the grid: the grid settled and drew its rows; its stylesheet arrived and is the one its script was built with
(no notice of another version's); under a Wrapper it stands inside that design system's surface; a press on a cell
and ArrowDown move the Focus; and the browser, and the Blazor host's log, reported nothing. The grid's own
behaviour stays layer 3's on the hosts, which a Starter's application would only repeat
([ADR-0370](./0370-the-whole-family-moves-to-typescript-and-blazor-only-adapts-it.md) section 11's rule that a
browser test earns its run).

### 5. Where they live

A Starter is not a library, so it is kept out of the folders whose rules are a library's:

- `starters/create/` is a member of the npm workspace, outside `packages/`: it has no public surface for API
  Extractor to hold, no Script Core rules to keep, and is not counted in the Script Core's coverage. Its command is
  linted, type-checked and tested with the workspace (`npm run lint | typecheck | test | build`). Its templates are
  an application's files and are not: the check type-checks and builds each where it is written.
- `dotnet/starters/ExGrid.Templates/` is outside `dotnet/src/` and outside the solution: it compiles nothing, ships no
  assembly and so has no `PublicAPI` baseline, documentation file or symbol package. `check.sh` is the only way in,
  as it is for `ExGrid.PackageSmoke`.

### 6. Published by the same tag, after the family

`release.yml` publishes `ExGrid.Templates` with the sixteen, from the `.feed` the package job tested, and
`@ex-grid/create` after the twenty-three, last in `publish-order.txt`, so that a Starter is never on a registry
before a package it writes. Its npm dist-tag is the packages' (`next` for a prerelease and a release candidate,
`latest` for a version without a suffix), so `npm create @ex-grid@latest` writes the latest signed-off version and
`@next` the newest prerelease. A NuGet prerelease is taken by its version, `dotnet new install
ExGrid.Templates::<version>`.

Two first publications need the maintainer, as every new package did:

- **npm**: a Trusted Publisher is set only on a package that exists. Until `@ex-grid/create` has been published
  once, the `NPM_TOKEN` secret release.yml falls back to must be present, or the first version is published by
  hand from the tarball the release run kept; its Trusted Publisher is then set on npmjs.com like the others'. As
  for any package's first version, npm's `latest` names that first version, a prerelease, until a version without a
  suffix is published.
- **nuget.org**: the Trusted Publishing policy names this repository and `release.yml`, not a package, so the first
  push of `ExGrid.Templates` creates it under the policy owner's account
  ([ADR-0042](./0042-prereleases-ship-before-sign-off-and-only-a-stable-version-waits-for-it.md), "Trusted Publishing
  covers the new package IDs").

## Options considered

- **A sample repository to clone, instead of a package.** Rejected: it has no version, so it drifts from the family
  the day after it is written, and nothing checks it against the packages a tag publishes.
- **One template for every product, or a page for each.** Rejected for now: a first page that teaches one grid is
  what a first application needs, and each product's Installation section adds the next package. A Starter that
  writes a Sheet, a pivot or a Board is a rewrite of this ADR.
- **Prompts, as `npm create vite` asks for a framework and a variant.** Rejected (section 2): a prompt answers
  differently for an agent, a script and a person, and a script cannot answer one.
- **Ranges for the third-party packages, as `npm create vite` writes them.** Rejected (section 3): the application a
  person gets would be one no check built.
- **A Starter for Next.js or another React framework.** Left for later: the family's React packages are client
  components, and how they sit in a server-rendering framework is not yet written on the Docs Site.

## Consequences

- Installation gains "Start from a Starter" on both pages, the README's Getting started names both commands, and
  `docs/definition-of-done.md` gains **PRE-7**, which the two package checks verify.
- A version bump of React, Vite, TypeScript, Mantine, MUI, Emotion or MudBlazor in the repository moves the templates'
  versions in the same change, or the Starter's tests fail. `node tools/starters/sync-versions.mjs` moves them
  (ADR-0530's note of 2026-12-13: the bot reads the workspace and not the templates).
- The family's count grows on each registry by one package, which is not a library: "sixteen" and "twenty-three"
  still count the libraries, and the Starters are named beside them where a tag's contents are listed.
- A change to Installation that a Starter's application already does (a new step, a new requirement) is a change
  to the Starter's templates in the same branch, as it is to the Docs Site's Examples.
