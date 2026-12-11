Product: ExGrid
Kind: Added
Docs: getting-started#start-from-a-starter
ADR: 0550

Two Starters write a first application with a grid on its first page, at the family's version: `dotnet new install
ExGrid.Templates` then `dotnet new exgrid -o MyApp` writes a Blazor Web App, with `--chrome mudblazor` for MudBlazor's
controls, and `npm create @ex-grid@latest my-app` writes a Vite application for React, with `-- --chrome mantine` or
`mui`. Installation for React now also says which CSS target a Vite build needs to keep the stylesheets' colours.
