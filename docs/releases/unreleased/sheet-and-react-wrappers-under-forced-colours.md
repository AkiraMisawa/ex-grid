Product: ExSheet
Kind: Fixed
Docs: exgrid/appearance#dark-scheme
ADR: 0583

Under forced colours (Windows contrast themes), a Sheet's Cell Editor is outlined, so the edited cell is told from its neighbours, and a cell's own Fill is kept with its Font colour over it, where the browser used to drop it; a cell with no Fill still takes the system's colours. A Consumer who wants the system's colours on every cell sets `forced-color-adjust: auto` on `.ex-sheet .ex-cell`. The Mantine and MUI Wrappers of ExGrid now outline their chosen completion candidate, and MUI's menu item under the keyboard, there.
