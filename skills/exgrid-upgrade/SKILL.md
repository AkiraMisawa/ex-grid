---
name: exgrid-upgrade
description: Move a project to a newer version of the ExGrid family, the @ex-grid/* npm packages or the ExGrid.*, ExSheet.*, ExPivot.*, ExChart.* and ExBoard.* NuGet packages. Use when asked to upgrade, update or bump any of them, or when a build or a test fails after their version changed.
license: MIT
---

# Upgrading ExGrid

Every package of the family ships together, at one version, from one tag. An upgrade moves all of them
at once, and the Release notes say what each version changed.

## 1. Find the two versions

- **From**: what the project has installed. React: `npm ls` for each `@ex-grid/*` package. Blazor:
  `dotnet list package`. If the packages are not all at one version, that is the first thing to report.
- **To**: the version the person names. If they name none, take the newest version without a suffix
  (`npm view @ex-grid/react version`, or the package's page on nuget.org) and say which you took. Take
  a prerelease (`-rc.N`, `-beta.N`) only when asked.

## 2. Read what changed between them

Fetch `https://akiramisawa.github.io/ex-grid/release-notes.md`. It is large: read only the versions
after **From** up to **To**. Each version is a second-level heading, newest first, and under it:

- **Breaking changes**: each says what a Consumer changes. These are the edits to make.
- **Behaviour changes**: each says what a user will now see. They may need no edit, and the person
  needs to hear them.
- **Known limitations**, on a release: what the version does not do.
- One heading per product, with what was added and fixed.

If a version between the two is missing from the file, say so and stop: do not guess what it changed.
If the file cannot be fetched, each version's notes are also the text of its GitHub release, at
`https://github.com/AkiraMisawa/ex-grid/releases`.

## 3. Move every package in one change

- **React**: set every `@ex-grid/*` dependency to **To**, exactly, and install.
- **Blazor**: set every package of the family to **To**, in the project files or in
  `Directory.Packages.props`.

A Wrapper depends on exactly its own version of the product it wraps, so never leave the family at two
versions.

## 4. Apply the breaking changes, then build

Make the edit each Breaking change names, where the project uses what it names. Then build or
typecheck. An error that no note explains is not something to silence: read the page of the member it
names (`https://akiramisawa.github.io/ex-grid/llms.txt` lists the pages), and if the page and the
package disagree, report it as a defect at `https://github.com/AkiraMisawa/ex-grid/issues`.

Run the project's tests. A test of a grid that now fails on timing should wait for the Settled Mark,
`data-ex-settled` on the grid's root, not for longer.

## 5. Report

- The two versions, and every package moved.
- Each Breaking change that applied, with the edit made for it.
- Each Behaviour change the project's users will see, in the notes' own words.
- Anything left failing, with what it says.
