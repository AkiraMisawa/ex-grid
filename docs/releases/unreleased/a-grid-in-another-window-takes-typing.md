Product: ExGrid
Kind: Fixed
Docs: getting-started/react#a-grid-in-a-window-your-page-opens
ADR: 0090

A grid drawn in a second window the page opened (`window.open`, through a portal, as a docking layout pops a panel out) is
edited there as it is on the page. Typing into a cell threw as the Cell Editor opened, `Internal: the built-in Cell Editor
is an input.` or, under a Chrome that draws the field, `takeFocus is handed the field chrome.cellEditor drew, ...`, and
the edit was lost; under React the error also closed the window. A press on a column's menu button opened nothing, and
nothing was said. The grid asked whether an element was an input, or an event a key, of the window its script runs in,
and a second window's elements and events are that window's own (issue #577).
