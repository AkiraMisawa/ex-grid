Product: ExGrid
Kind: Added
Docs: exgrid/clipboard#copy-and-paste-by-touch
ADR: 0700

The first part of touch support: on a touch screen a long press on a cell opens the Context Menu, a double tap
opens the edit on a cell that takes one, and a tap selects without opening the software keyboard (the Keyboard
Field takes `inputmode="none"` after a touch). The Context Menu now offers **Paste** on every grid that takes a
paste, for a mouse too (`gridCommandIds.paste`, `GridCommandIds.Paste`): it reads the clipboard in the gesture
that chose it, and a read the browser refuses is a paste refused as `unreadable`. A grid that takes a paste shows
one more item in its Context Menu, after the two Copy items.
