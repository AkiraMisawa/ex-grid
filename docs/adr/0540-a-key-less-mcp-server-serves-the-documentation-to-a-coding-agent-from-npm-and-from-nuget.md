# A key-less MCP server serves the documentation to a coding agent, from npm and from nuget.org

*Decided with the user on 2026-12-11, in the project thread "Add docs for AI agents", from the research
of 2026-12-10 into what to develop next. The user was asked on a decision card in which form a key-less
MCP server ships (the exchange was in Japanese; it is given here in English): an npm package run with
`npx`, which was the one recommended; a NuGet .NET tool run with `dnx`; both; or not now. The user chose
both. On a second card the same day the user was asked where the server reads the documentation from:
carried in the package, which was the one recommended, or fetched from the Docs Site. The user chose
the package. What the server answers and how two packages are kept one server are this ADR's own,
inside that frame.*

This continues [ADR-0110](./0110-the-docs-site-is-a-webassembly-app-on-github-pages-and-its-examples-show-the-code-they-run.md),
whose passage "The pages as text" left an MCP server to a record of its own, and adds two packages to
the repository of [ADR-0019](./0019-one-repository-many-packages.md): `packages/mcp` and
`dotnet/src/ExGrid.Mcp`.

## Context

Since ADR-0110's addition the Docs Site publishes every page as Markdown, with an `llms.txt` that lists
them. An agent that is given the address and can fetch it reads the documentation. Three things remain
that a file on a site cannot do.

- **The site describes one version, the newest.** A project that has 0.5.0 installed and reads the site
  a year later reads about a later version. Each file says which version it describes, so the agent can
  notice, but nothing offers it the text of the version the project has.
- **Not every agent can fetch.** A coding agent often runs where outbound requests are refused or limited
  to a list. This repository's own cloud sessions could not reach `akiramisawa.github.io` with a plain
  request on 2026-12-11.
- **A page is larger than an agent reads at once, and nothing searches across pages.** Measured on the
  text written from `main` on 2026-12-11: 45 pages and 744 type pages, 4.7 MB. `exgrid/columns.md` is
  139 KB, the Release notes 678 KB, and 24 files are over 40 KB. The median section under a second-level
  heading is 4 KB. An agent that wants "what happens to a paste larger than the selection" wants one
  section of one page, and has to know which.

The Model Context Protocol is how a coding agent is given such a source as tools it can call. The
libraries a Consumer compares this one with ship a server for it: AG Grid (`npx ag-mcp`), MUI
(`@mui/mcp`) and Mantine (`@mantine/mcp-server`, which reads static data its docs site publishes) on
npm; Syncfusion and Telerik as NuGet packages run with `dnx`, each behind a key and a licence; Radzen
lists its server among paid features. The family has two kinds of Consumer. A React project has Node
and may have no .NET SDK; a Blazor project has the .NET SDK, whose `dnx` runs a tool package without
installing it (from .NET 10), and may have no Node. That is why the user chose both.

The protocol's revision of 2026-07-28 made it stateless and removed the `initialize` handshake of the
revisions before it. The official SDKs for TypeScript (`@modelcontextprotocol/server`) and for C#
(`ModelContextProtocol`) implement that revision in their 2.x lines and still answer a client that
speaks an earlier one.

## Decision

### 1. Two packages, one server

| | Package | Run by |
|---|---|---|
| npm | `@ex-grid/mcp` | `npx -y @ex-grid/mcp@<version>` |
| nuget.org | `ExGrid.Mcp`, a .NET tool of package type `McpServer` | `dnx ExGrid.Mcp@<version> --yes` |

Each is a process the agent's client starts on the developer's machine and speaks to over standard
input and output. **It asks for no key, no account and no licence, and it reports nothing to anyone.**
The two are one server: the same tools, the same text, and the same answer to the same call (section 5).

### 2. The server holds the text of its own version, and opens no connection

Each package carries the Markdown that ADR-0110's tool writes for the tag the package is built from:
every page, every type page and `llms.txt`, with the index of section 5. `llms-full.txt` is not
carried; it is the same pages a second time.

- **A server answers for the version it carries.** `@ex-grid/mcp@0.5.0` describes 0.5.0 for as long as
  it exists. A project names the server at the version of the packages it has installed, and its agent
  reads what is true of that version. The site cannot give this, and a server that read the site could
  not either.
- **Every answer names the version**, as every page of text does under its title. An agent that sees
  another version in the project's own manifest can say so.
- **It works where nothing can be fetched.** After the package is on the machine the server needs no
  network.
- **It reads nothing but its own files and writes nothing.** It does not look at the project it is
  started in. A page is found by its name in the index the package carries; nothing a caller sends is
  ever joined into a path.

Measured on 2026-12-11, the text is 4.7 MB and 1.2 MB compressed, before the index.

### 3. What the server says is what the site says

Nothing is written for the server. Its text is the page as the site draws it (ADR-0110), so the three
cannot disagree: a correction to a page reaches the site at its next publish and the server at the next
version. A thing the site does not show, the server does not have. The TypeScript packages' surface is
the types an installed package ships, at exactly the project's version, as `llms.txt` says; if the site
comes to show that surface, the server has it from that version on.

### 4. Three tools

- **`list_pages`** answers `llms.txt`: what the family is, what to know before reading, and every page
  by product with its lead. An optional `product` narrows it to one group.
- **`search_docs`** takes a `query` and answers the sections that match it best, each with its page, its
  heading, the heading's path on the page and its size. An optional `product` narrows it, and `limit`
  says how many (10 unless said, 50 at most). The answer says how many sections matched in all.
- **`read_page`** takes a `page` (the name `list_pages` and `search_docs` give, such as
  `exgrid/clipboard`, or a type's, such as `reference/api/exgrid-gridcolumn-1`) and optionally a
  `section`, by its anchor. With a section it answers that section whole, the sections under it
  included. Without one it answers the page whole when the page is no larger than the bound, and
  otherwise the page's lead and its outline: every heading with its anchor and its size.

The rules that hold for the grid hold here (principle 1).

- **Nothing is cut.** A page over the bound is answered as its outline, never as its first part. A
  section over the bound that has sections under it is answered as its own text and their outline. A
  section over the bound with none under it is answered whole, and says its size first. The bound is
  40,000 characters.
- **Nothing is guessed.** A `page` or a `section` that names nothing is refused, and the refusal says
  how to find the names. A query with no term in it is refused. A search that matches nothing says so.
- **An answer never depends on what was asked before** (principle 6). The server keeps no state between
  calls, which is also what the protocol's current revision asks of a server.

There are no resources and no prompts in the first version. Every client hands tools to the model;
whether a model can reach a resource without the developer attaching it differs by client.

### 5. One behaviour in two languages

Two implementations of a search drift. So the part that could drift exists once.

- **The index is written once, by the tool that writes the text.** For each section it holds the
  heading's path, the anchor, where the section starts and ends in its file, and for each term of the
  section a whole-number weight: most for a term in the section's own heading, then for one in a
  heading above it or in the page's title, then for a name written as code, then for one in prose. In
  prose a term counts three times at most, and for less in a section longer than 6,000 characters, so
  that a long section does not come first for its length. The weight is multiplied by how rare the term
  is among the sections, from 1 to 6. Words nearly every section holds (`the`, `of`) are left out. A
  type page is indexed by its type's and its members' names.
- **A server only splits the query into terms, adds the weights, and sorts.** A term is a run of ASCII
  letters and digits, lowercased; an identifier also gives its parts at each capital, so `CopyAnswer`
  is found by `copy answer`. Sections are ordered by how many of the query's terms they hold, more
  first, then by their sum, larger first, and equal sums by their place in `llms.txt` and then on the
  page. There is no floating-point arithmetic and no culture in it: a letter's case is changed and a
  space is trimmed by rules written here, for ASCII alone, in both languages.
- **A call's arguments are read by the server, not by its SDK.** Each SDK is told the arguments' schema,
  for the client, and checks nothing against it. An argument a tool does not take, one of the wrong
  kind and a needed one that is missing are refused in the server's own sentences, which are therefore
  the same from both. A JSON `null` is an argument not given.
- **Shared cases judge both.** `tests/cases/mcp/` holds calls and their expected answers as JSON,
  run by Vitest against the TypeScript server and by xUnit against the C# one, as layer 1's cases are
  (ADR-0350 section 5), over the documentation of a small site kept beside them, bundled with a bound
  of 900 characters so that it has pages and sections over the bound. The same folder holds what a
  server lists as its tools, which both are held to.
- **The packed packages are compared.** A check of their own (`tools/mcp-package/check.mjs`, CI's `mcp`
  job), beside the libraries' (ADR-0042), writes the text, packs both, and starts each from its packed
  file as a client would: the installed tarball's `exgrid-mcp`, and `dnx ExGrid.Mcp@<version>`. It
  speaks to each in the revision of 2026-07-28 through the official client, and in the handshake of
  2025-06-18 and of 2024-11-05 in JSON lines of its own. It calls every tool over all of the
  documentation (every group, every page, every section, a search for every page's title) and fails on
  any difference between the two answers, in what each says it is, or in the tools each lists. What an
  SDK says of its own capabilities is not compared: one says its list of tools may change and the other
  offers logging, and this server does neither.

### 6. The protocol is the official SDKs'

Each server is written on the official SDK of its language, in its 2.x line, and speaks over standard
input and output only. Following a revision of the protocol is an update of the SDK, not work here. The
C# server takes the SDK's core package, `ModelContextProtocol.Core`, which is the protocol without the
hosting an application server needs. A call for a tool neither has is the protocol's error, which each
SDK raises; the C# server words it as the TypeScript SDK does.

- `@ex-grid/mcp` is one bundled file with its text beside it and **declares no dependency**: the SDK is
  bundled at build from the workspace's lockfile, so installing the package runs no one else's install
  script and resolves nothing at the developer's machine.
- `ExGrid.Mcp` targets `net10.0`, depends on the framework and rolls forward to a newer major
  ([ADR-0022](./0022-packages-target-net10-and-run-on-everything-newer.md)). It is one package, not one
  per platform: `dnx` comes with the SDK, so a runtime is there. It embeds `.mcp/server.json`, which
  nuget.org reads to show how the server is started.
- Nothing in the family references either package, and neither references a product. The projects'
  references hold that, as they hold every integration apart (ADR-0019).

### 7. Version and release

Both carry the family's one version and are published by `release.yml` with the other packages
(ADR-0042, ADR-0205), each after the libraries of its registry. They are no product's. ADR-0042's table
of the family's packages by product, which the Docs Site's Packages page and its API reference read,
does not list them, and a version's `Packages:` line (ADR-0190) does not name them. The text they carry
is written for the tag before they are packed, with the tag's version, by the same tool run the site's
publish makes after it. One line differs from the site's: the day the version reached nuget.org, which
the Release notes state only once the push has happened, and the packages are packed before it. Neither has a public surface: the npm
package exports nothing and the tool's types are internal. A change to a tool's name, its arguments or
the shape of its answer is a change a Consumer's agent sees, and takes a Change Note (ADR-0190).

### 8. The site says how to connect it

"Using ExGrid with AI tools" gains a section with the configuration for each common client, in both
forms, and says to name the version the project has installed. `llms.txt` names the server. Each
package's readme says the same in a few lines.

## Not decided here

- **Agent skills** for a Consumer's project (a quick start, a migration), which are plain files and a
  decision of their own.
- **Listing the server** in the MCP Registry and in directories. `server.json` is written so that it
  can be; publishing there is the owner's step once a version exists.
- **A hosted server** over HTTP. It needs a host, and GitHub Pages runs none.
- **Tools that act on a project**: detecting its version, planning an upgrade, writing code into it.
- **An agent that operates a running grid** (WebMCP, or a schema of the View State that a model fills
  in). That is the grid's surface, not the documentation's.

## Considered and rejected

- **A server that fetches the text from the Docs Site**, as Mantine's does. The package is small and a
  correction reaches it at once. But the site holds one version, so the server would describe the newest
  to a project on an older one; it needs the network on every start; and the same call would answer
  differently on another day.
- **One implementation, wrapped by the other package**: a .NET tool that starts Node, or an npm package
  that downloads a .NET binary. Either needs both toolchains on the machine, which is what shipping both
  was chosen to avoid.
- **A self-contained NuGet package per platform**, the template's default. It is six or more packages a
  version for a server that reads text, and `dnx` already requires the SDK.
- **The protocol written by hand, with no SDK.** The surface used is small, but the revision of
  2026-07-28 replaced the handshake, and keeping up with that is what the SDKs do.
- **A search library in each language** (lunr, Lucene.NET). Two rankings that cannot be held equal, and
  a dependency each. **A search by meaning**, with embeddings, needs a model or a service, and so a key.
- **Each page as a resource.** See section 4. It can be added beside the tools without changing them.
- **A key or a sign-up, to count use.** It is what the commercial grids ask. The site says "No
  analytics" of itself, and the server is the same.
- **The whole text in one tool's answer.** It is larger than a model reads, and a client would cut it
  where the server cannot see.

## Consequences

- `packages/mcp` and `dotnet/src/ExGrid.Mcp` are added, with their tests and `tests/cases/mcp/`.
  `samples/ExGrid.Docs.Markdown` also writes the index. CI gains a job, `mcp`, which writes the text,
  packs the two and runs section 5's comparison, and `release.yml` publishes the two files that job
  tested. The Definition of Done gains section 35, MCP-1 to MCP-8.
- Two dependencies enter the repository, the two SDKs, for these two packages alone. ADR-0530's bot and
  its weekly watch cover them.
- npm sets a Trusted Publisher only on a package that exists, so `@ex-grid/mcp`'s first publish goes
  out under `NPM_TOKEN`, as each package's did, and the owner then names its Trusted Publisher.
- Every version is also a release of the documentation to agents. A page corrected between versions is
  right on the site and wrong in the server of the version before, which is the same as the packages
  themselves.
- The page "Using ExGrid with AI tools" and `llms.txt` name the two packages, and each has a readme.
  The Packages page and the API reference do not: they list ADR-0042's table, and a program has no
  public surface to list.
- The first version that carries them is the one after 0.4.0.
