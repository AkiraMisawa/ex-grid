Product: ExGrid
Kind: Added
Docs: exgrid/clipboard#copy-and-paste-by-touch
ADR: 0700

A Context Menu opened by a long press stands inside the part of the page the user sees, beside the finger, instead
of inside the grid's box, which on a phone is often wider than the screen. It follows the visual viewport while it
stands (a software keyboard, a zoom). A menu opened by the mouse or the keyboard stays where it was. Inside an
ancestor with a `transform`, `filter` or `contain`, the menu is placed against that ancestor for now.
