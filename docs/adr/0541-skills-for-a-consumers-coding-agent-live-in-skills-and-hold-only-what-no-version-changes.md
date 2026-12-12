# Skills for a Consumer's coding agent live in `skills/`, and hold only what no version changes

*Asked for by the user on 2026-12-11 with the rest of the documentation for AI agents: the research of
2026-12-10 names Consumer-facing skills beside the pages as text
([ADR-0110](./0110-the-docs-site-is-a-webassembly-app-on-github-pages-and-its-examples-show-the-code-they-run.md))
and an MCP server. Where the skills live, what they hold and how they are kept true are this ADR's own,
and are stated in the pull request.*

## Context

The site's pages are published as Markdown, and an agent reads them once it has been told where they
are. A project tells its agent in the file the agent reads at the start of a task; "Using ExGrid with
AI tools" gives the lines to put there.

A skill is the other way an agent is told. It is a folder with a `SKILL.md`, in the Agent Skills
format: a name, a description of when to use it, and instructions. The agent loads it by itself when a
task matches the description. One tool, `npx skills add`, copies a skill from a repository into the
folder each of some seventy agents reads (`.claude/skills`, `.agents/skills` and the rest). Mantine
keeps three in a repository of their own; AG Grid, Next.js and Angular ship theirs.

Two things make a skill unlike a page. **It is a procedure**: what to do first, what to read, how to
check. And **once installed it is a copy in the Consumer's repository**, which stays as it was when the
packages beside it move to another version.

This repository already has skills, under `.claude/skills/`. They are for a session that works on
ExGrid, and are another project's files. They are not for a Consumer.

## Decision

### 1. The Consumer's skills are `skills/<name>/SKILL.md`, in this repository

One repository holds the family ([ADR-0019](./0019-one-repository-many-packages.md)), and the skills
are part of what it says about itself. A change that makes a skill's sentence false corrects the skill
in the same branch, as it corrects the page ("The Docs Site moves with the change").

The folder's name is the skill's name. Every name begins with `exgrid`, so that it reads as ours in a
project that has many.

### 2. Two skills first

- **`exgrid`**: writing or changing code that uses any product of the family. Find the version and the
  framework the project has; read the page for the feature before writing; never write a name that
  neither the documentation nor the package's own types show; the handful of places where the family
  differs on purpose from other grids; wait for the Settled Mark in a test.
- **`exgrid-upgrade`**: moving a project to a newer version. Read the Release notes between the two
  versions; move every package at once; make the edit each breaking change names; report each
  behaviour change.

### 3. A skill holds the procedure and what no version changes

An installed skill does not move with the packages, so it must not say what a version can change.

- **It holds**: how to find what the project has, where the documentation is and that it is read first,
  the principles the ADRs call the spine (the grid holds no rows, an edit is reported, a refusal is
  whole, `####`, sizes are parameters), and how to check the work.
- **It never holds**: a parameter's list, a default's value, a version's number, an Example's code.
  Those are read from the page it names, or from the installed package's own types.
- **It names pages by their Markdown address**, whole, since a skill is read in a project that has no
  other way to find them.

### 4. What can be held, is held

A skill is prose that nothing compiles. A test (`SkillsTests`) holds what can be: each skill's front
matter is one the installer accepts, with the folder's name; and every address of the site a skill
names is a file the site writes, and its section one the page has. A page renamed, or a section
retitled, under a skill fails the push that did it.

### 5. Installed by name

```sh
npx skills add AkiraMisawa/ex-grid --skill exgrid exgrid-upgrade
```

The installer walks a repository for every `SKILL.md`, the agent folders included. Measured on
2026-12-11 against this repository: it lists thirteen, of which eleven are the repository's own under
`.claude/skills/`. So the documentation gives the command with the names. Copying the folders by hand
is the same thing.

## Not decided here

- **Skills inside the packages** (`node_modules/@ex-grid/react/skills`), which would move with the
  version and could then say more.
- **What the `exgrid` skill says of the MCP server.** Until a version ships one it says nothing; from
  then it names the server's tools as the first way to read.
- **A skill for each product**, or for coming from another grid. Each needs pages that do not exist yet.

## Considered and rejected

- **A repository of their own**, as Mantine has. `npx skills add owner/repo` would then list only the
  Consumer's skills. But a change that makes a skill false would be in another repository, never in the
  same pull request, and no test could hold a skill's addresses against the pages.
- **Marking the repository's own skills internal**, so that the installer hides them. They are another
  project's files, replaced whole when they are updated.
- **Under `.claude/skills/`.** A session that works on ExGrid would load them, and they are written for
  a project that uses it.
- **A skill generated from the page.** The page's list of what an agent gets wrong and the skill's
  section 3 overlap. A generated skill has to be committed, since the installer reads the repository,
  and so it is one more built file to keep fresh. The overlap is six rules that are decisions, each
  with the address of its page, which the test holds.
- **A skill that restates the documentation**, so that it works with no network. It would be the
  documentation of the day it was installed. Without a network the skill sends the agent to the types
  the installed package carries.

## Consequences

- `skills/` is a top-level folder, beside `packages/` and `dotnet/`.
- `dotnet/tests/ExGrid.Docs.Markdown.Tests` reads it.
- "Using ExGrid with AI tools" gains a section, Skills.
- `AGENTS.md` is not changed by this ADR. Its section "The Docs Site moves with the change" is where
  a line for `skills/` would go, and that is the user's to add.
