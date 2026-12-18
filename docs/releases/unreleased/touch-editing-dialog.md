Product: ExGrid
Kind: Added
Docs: exgrid/editing#editing-by-touch
ADR: 0700

An edit begun by touch (a double tap) opens in an editing dialog across the top of the visible part of the page,
named by its cell, with the field, **Cancel** and **OK**. It commits and validates as the inline edit does, and it
follows the software keyboard, a rotation or a zoom with the typing kept. Mouse and keyboard editing still edit in
place. The buttons' words are the new labels `edit-dialog-cancel` and `edit-dialog-commit`, and the dialog stands on the new Visual Token `--ex-frame-layer` (its `z-index`, 1400 or the Chrome's modal level).
