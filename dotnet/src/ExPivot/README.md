# ExPivot

Excel's PivotTable for Blazor, drawn by [ExGrid](https://www.nuget.org/packages/ExGrid) as that
grid's Consumer. The component is Blazor's adapter over ExPivot's Script Core, `@ex-grid/pivot`, which this package
ships: the report, the pane and what each input means are the Script Core's, in the browser, on both hosting
models, and the data stays the application's, in .NET. The application hands ExPivot a **Pivot Source**: its own records with the
**Pivot Fields** they carry, answered in the process, or a server that answers the same questions.
The user builds a report in the **PivotTable Fields** pane — Filters, Columns, Rows, Values, with
drag and drop, each field's menu, Filter…, Field Settings… and Value Field Settings… — sets its
form from the Pivot Toolbar's Layout menu, and reads it with ExGrid's selection, keyboard and
clipboard. The application persists the **Pivot Layout**.

- Excel's semantics: the source answers Leaf Aggregates in .NET, and the Script Core's engine builds the report
  from them in the browser: Sum to Varp, subtotals and grand totals, the Compact, Outline and Tabular forms, expand and
  collapse, Hidden Items, sorting by label or by value, Show Values As, and Show Details.
- A number that does not fit is `####`, never a shorter number; a copy carries the full-precision
  values; money is summed exactly.
- Find (Ctrl+F) over the report as shown: every row label, value and total laid out, by its displayed
  text, and every column label and value caption in the headers, the matches on screen marked; a
  collapsed group is not searched inside, and nothing expands. Ctrl+H is refused and said: a report is
  not written.

> **ExPivot ships with ExGrid, at the same version;** upgrade them together. While the version is
> `0.x`, the API may change from one version to the next; each version's
> [Release Notes](https://akiramisawa.github.io/ex-grid/release-notes) say what changed.

## Requirements

- **.NET 10**, Blazor WebAssembly or Server, on a Chromium browser (as ExGrid). .NET 11 is not supported yet: see the Known limitations of the [Release Notes](https://akiramisawa.github.io/ex-grid/release-notes).

## Install

```sh
dotnet add package ExPivot
```

Add `--prerelease` for a prerelease, a version with a suffix such as `-rc.1`.

Place both stylesheet components in the head, each at the address of the file its package was
built with: `<ExGridStylesheet />` and `<ExPivotStylesheet />` in `App.razor`'s `<head>` in a Blazor
Web App, or root components in a standalone application's `Program.cs`:

```csharp
builder.RootComponents.Add<ExGrid.Components.ExGridStylesheet>("head::after");
builder.RootComponents.Add<ExPivot.Components.ExPivotStylesheet>("head::after");
```

## A first pivot

```razor
@using ExPivot
@using ExPivot.Components
@using ExPivot.Engine

<ExPivot Source="_source" @bind-Layout="_layout" ViewportHeight="420" />

@code {
    private static readonly PivotField<Sale>[] Fields =
    [
        new("Region", PivotFieldType.Text, s => s.Region),
        new("Product", PivotFieldType.Text, s => s.Product),
        new("Date", PivotFieldType.Date, s => s.Date, format: "yyyy-MM"),
        new("Amount", PivotFieldType.Number, s => s.Amount),
    ];

    // Held in a field: a new source is a refresh.
    private PivotSource _source = PivotSource.From(LoadSales(), Fields);
    private PivotLayout _layout = new()
    {
        Rows = [new PivotFieldPlacement("Region")],
        Values = [new PivotValueField("Amount", PivotAggregation.Sum)],
    };
}
```

- **Source** takes the Pivot Source: `PivotSource.From(records, fields)`, a Snapshot, or a server's source,
  `PivotSource.Fetch`, whose delegates ask your server through your transport. Every question the report asks
  crosses to .NET, and the source answers it there with its Leaf Aggregates; the report and its totals are built
  from them in the browser. A slow answer leaves the report under its loading indication, and a newer question
  cancels the old one. A new source is a refresh.
- **Layout** is View State. `PivotLayoutJson.Write` and `Read` give it a versioned JSON form to
  store as a user's setting. `LayoutChanged` is raised for the layout the report shows.
- **Show Details**, from a double click on a value or the Context Menu, opens the records behind
  it in a tab at the report's foot. `DetailsView="PivotDetailsView.Dialog"` opens a dialog
  instead, and a Consumer that listens to `OnShowDetails` takes them itself: `PivotDetails` names
  the cell and pages its records under the report's Source Version.
- **Caps** (`PivotCaps`) refuse, by name, a layout whose report is too large to read: 200,000
  leaves and Excel's 1,048,576 rows and 16,384 columns by default.
- **A large report never holds the page.** The report is built in slices (`Slicing`, the Script Core's when left
  out), under the loading indication, with the report on screen kept until the new one is complete; a newer
  gesture supersedes the work.
- **Live data.** ExPivot listens to the source's `Changed` — a server's source raises it when you
  call `NotifyChanged`, however you learn of the change (SignalR, polling, a message bus) — and
  asks the source again. Changes are gathered and the report
  is redrawn at most every `RedrawInterval` (250 ms; zero redraws on every change). A change of
  values keeps the Selection and any open menu or panel. A value cell whose shown text changed is
  marked for `ChangeHighlightDuration` (one second); a new layout, a sort or a collapse marks
  nothing. When the newest data cannot be shown — it breaks a cap, the source fails, or a Refresh
  fails — the report stays as it was, and a notice under the Pivot Toolbar says what happened and
  as of when, with Retry; meanwhile its value cells are painted in a muted colour, still readable,
  the Visual Token `--ex-pivot-stale-value-color`, and Copy is refused, saying as of when the data
  is, since a paste would lose that. While a new version's Items are on their way, the report
  filter band and Filter… keep the ones they listed.
- **ShowFieldList** can be bound (`@bind-ShowFieldList`) to remember the pane the user hid or
  showed from the Pivot Toolbar.
- **Label** replaces any word by its id. The English is Excel's English (UK) edition's under an
  `en-GB` UI culture (`Max. of Amount`, `Summarise value field by`) and its English (US) edition's
  under any other (`Max of Amount`); `Label="PivotWords.EnglishUnitedKingdom"` gives the UK words
  under any culture, and `Label="PivotWords.Japanese"` speaks the words of Excel's Japanese
  edition. No culture changes the language, and the report's `Culture` changes no word.
- **Chrome** (`IPivotChrome`) draws the Field List, the Pivot Toolbar, the menus, the panels, Show Details' tabs
  and dialog, and the Stale Report's notice in Razor, in another design system: its `ScriptSlots` names the parts
  it draws, each from a view of data the Script Core hands it, and its `GridChrome` dresses the report grid. For
  MudBlazor, use `ExPivot.MudBlazor`.
