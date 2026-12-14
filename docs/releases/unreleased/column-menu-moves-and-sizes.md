Product: ExGrid
Kind: Added
Docs: exgrid/columns#resizing--reordering-and-hiding
ADR: 0581

A column's menu (Alt+↓ or its ▾) has **Move left**, **Move right** and **Column width…**, so a column is reordered and resized without a drag. A move reports the order a header's drag one place over would, and the Focus comes back on the moved column; a typed width is reported as a grip's drag would report it, and a width outside the column's MinWidth and 4,096 is refused where it was typed, never rounded into range. A Consumer listing the menu's commands, in a menu slot or a test, sees three more.
