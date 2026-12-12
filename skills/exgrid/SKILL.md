---
name: exgrid
description: Write or change code that uses ExGrid, ExSheet, ExPivot, ExChart or ExBoard, the Excel-like components of the @ex-grid/* npm packages and the ExGrid.* NuGet packages, in a React or Blazor application. Use whenever a task adds or changes one of these components (columns, sorting, filtering, editing, copy and paste, a pivot table, a chart, a board) or a test that drives one.
license: MIT
---

# Working with ExGrid

ExGrid is a family of Excel-like components for React and Blazor: ExGrid (a grid), ExSheet (a sheet
with Formulas), ExPivot (Excel's PivotTable), ExChart and ExBoard. It is younger than most of what you
were trained on, and it differs on purpose from the grids you know. **An option taken from another
grid library does not exist here.** Read before you write.

## 1. Find what the project has

- **React**: the `@ex-grid/*` entries of `package.json`, and the installed version with
  `npm ls @ex-grid/react`. `@ex-grid/mantine` or `@ex-grid/mui` means the project uses that design
  system's Wrapper, and its components are the ones to write.
- **Blazor**: the `ExGrid*`, `ExSheet*`, `ExPivot*`, `ExChart*` and `ExBoard*` package references
  (`dotnet list package`). `ExGrid.MudBlazor` and its siblings are the MudBlazor Wrappers.
- **Every package of the family is installed at one version.** If the project has two, say so before
  you change anything else: a Wrapper depends on exactly its own version of the product it wraps.

## 2. Read the documentation for that feature

The documentation site is an application, so fetching one of its pages returns no text. Every page is
also published as Markdown.

1. Fetch `https://akiramisawa.github.io/ex-grid/llms.txt`. It lists every page with one line on what it
   covers.
2. Fetch the pages for the feature at hand. A page's file is its route with `.md` added:
   `https://akiramisawa.github.io/ex-grid/exgrid/clipboard.md`. Each holds the page's prose, its tables
   and every Example's code for Blazor and for React.
3. The files describe the newest version, and say which under their title. If the project has an older
   one, read `https://akiramisawa.github.io/ex-grid/release-notes.md` for what changed since, before
   you rely on a parameter or a default.

If nothing can be fetched, the installed packages carry their own surface, at exactly the project's
version:

- **TypeScript**: `node_modules/@ex-grid/<package>/dist/index.d.ts` declares every option, with its
  description.
- **.NET**: the XML documentation beside each assembly in the NuGet cache, such as
  `~/.nuget/packages/exgrid/<version>/lib/net10.0/ExGrid.xml`.

**If neither the documentation nor the package's own types show a name, it does not exist.** Say so
instead of writing it.

## 3. Where ExGrid differs on purpose

Each of these is a decision. Code that works around one brings back the defect it prevents.

- **The grid holds no rows.** It paints the rows a source gives it and asks that source to sort, filter
  and find. There is no row list to mutate and no per-column sort or filter switch that the grid
  executes. `GridSource.From` (`GridSource.from` in TypeScript) answers for a list in memory; a source
  of the application's own answers for a server.
  ([Data sources](https://akiramisawa.github.io/ex-grid/exgrid/data.md),
  [Sorting, filtering and find](https://akiramisawa.github.io/ex-grid/exgrid/sorting-filtering.md))
- **An edit is reported, never applied.** The grid runs the Cell Editor and tells the application what
  the user committed. The application applies it by handing back a new row. A row is replaced, never
  changed in place: the grid compares identities, so a row rewritten in place is not painted again.
  ([Editing](https://akiramisawa.github.io/ex-grid/exgrid/editing.md))
- **A copy or a paste that cannot be done whole is not done at all.** A copy past the cell cap copies
  nothing. A paste whose shape does not fit the selection is refused whole. Both say so, and
  `OnRefused` (`onRefused`) carries the reason. Do not cut the range down and try again.
  ([Clipboard](https://akiramisawa.github.io/ex-grid/exgrid/clipboard.md))
- **`####` is the grid working.** A number or a date too wide for its column is painted as hashes, as
  Excel paints it, because a cut-off amount reads as a smaller amount. Widen the column or shorten the
  format. Never clip the text with a stylesheet rule.
  ([Columns](https://akiramisawa.github.io/ex-grid/exgrid/columns.md))
- **A selection is positions, and it is dropped when the order changes.** After a sort, a filter or an
  inserted row, code that reads the selection reads nothing.
  ([Selection and keyboard](https://akiramisawa.github.io/ex-grid/exgrid/selection.md))
- **Sizes are parameters, colours are CSS.** Row height, header height and a column's width are given
  to the grid, because its arithmetic is computed from them. A height set in a stylesheet paints rows
  that the selection and the editor no longer line up with. Colours are CSS custom properties.
  ([Appearance](https://akiramisawa.github.io/ex-grid/exgrid/appearance.md))

The reasons are on the [Design](https://akiramisawa.github.io/ex-grid/design.md) page.

## 4. Check the work

- Build or typecheck. A name that does not exist fails here, which is the point of section 2.
- **A test that drives a grid waits for the Settled Mark, not for a time.** The grid's root carries
  `data-ex-settled` once it has finished with every input it was given. Read the grid then.
  ([Driving the grid from a script](https://akiramisawa.github.io/ex-grid/exgrid/selection.md#driving-the-grid-from-a-script))
- **A refusal is a result.** When the grid refuses a copy, a paste or an edit, report what it said. Do
  not write code that hides it.
- Say which pages you read and which version they describe, so the person can check your work against
  them.
