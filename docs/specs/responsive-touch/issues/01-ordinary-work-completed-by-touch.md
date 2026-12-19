# 01: Ordinary work is completed by touch, on phones and tablets

Status: ready-for-agent
Roadmap: ExGrid, ExSheet, ExPivot — Ordinary work completed by touch alone, on phones and tablets: selecting, copying, sorting, filtering and editing in the grid, ranges and Fill on a sheet, and building a pivot report.

**Why this ticket exists:** touch and phones joined the target on the day
[ADR-0045](../../../adr/0045-exgrid-is-a-desktop-grid.md) was revised, and nothing under
`docs/specs/*/issues/` said so. The Docs Site's Roadmap is read from the tickets
([ADR-0191](../../../adr/0191-the-roadmap-is-read-from-the-tickets-and-the-adrs-and-carries-no-dates.md)),
so it went on listing touch under "Not planned" beside a decision that had reversed it. This ticket is
the work's place in the tracker. It decides nothing: the decisions are ADR-0045 and ADR-0260 to
ADR-0263, and the criteria are the Definition of Done's
[section 34](../../../definition-of-done.md#34-responsive-layout-and-touch-rt), RT-1 to RT-19.

**What it is:** everything [the feature's entry point](../README.md) lists as not implemented, up to
the completion boundary ADR-0045 sets:

- the scoped pointer bridge and the initial capability hint (ADR-0260);
- keyboard preparation during an edit gesture (ADR-0261);
- external frames that follow the visual viewport (ADR-0262);
- ExPivot's touch placement over registered targets (ADR-0263);
- the gestures themselves, in all three products, under every Chrome and both hosting models: a tap
  selects, a double tap edits, a long press opens the Selection's actions, the Selection Handle moves
  the Extent, and Fill is entered from the action menu.

**Done when:** every RT criterion passes, and the runs on a real Android phone, an iPhone and an iPad
are recorded with their exact OS and browser versions. Until then a delivery says exactly what works
and what remains, and no page says the family supports phones.

**What is in already:** a grid that follows its box as it narrows, keeping its columns, their widths
and their order, with pinning suspended while it would leave nothing to scroll (RT-1). That is
responsive sizing, not touch support, and the products' Overview pages say so.

**In since 2026-12-18 ([ADR-0700](../../../adr/0700-touch-is-the-script-cores-every-chrome-carries-it-and-0-6-0-ships-it-whole.md)):**
ExGrid's base, in the Script Core and so in every Chrome and host: the gesture recogniser (tap, double tap, long
press, with ADR-0700's thresholds), a tap that selects without asking for the software keyboard, a double tap that
opens the inline edit (the editing dialog follows), a long press that opens the Context Menu, and the Context Menu's
Paste beside its Copy. Checked by layers 1 and 2 and by `touch.spec.mjs` under Chrome's touch emulation; nothing is
recorded on a real device yet. The user decided on 2026-12-18 that 0.6.0 ships this ticket whole, for all three
products and four Chromes (ADR-0700 sections 2 and 3).

**In since 2026-12-18, second part ([ADR-0700](../../../adr/0700-touch-is-the-script-cores-every-chrome-carries-it-and-0-6-0-ships-it-whole.md) section 7):**
the Selection Handle (RT-4's presentation switch and first capability report, RT-5's drag with whole axes kept and
no handle on a disjoint Selection, RT-12's cancelled drag keeping the last Selection). Checked by layers 1 and 2 and
by `touch.spec.mjs`; not yet on a real device.

**In since 2026-12-18, third part (ADR-0700 sections 8 and 9):** a Context Menu opened by a long press stands in
the visual viewport beside the finger (Q11's adaptive frame, ADR-0262), and an edit begun by a double tap opens in
the editing dialog (Q11, RT-7: field, Cancel and OK from the start, the same field and draft kept as the visual
viewport moves). The grid places these frames itself, inside its root (Q22, decided with the user 2026-12-18; ADR-0700 section 9). Checked by layers 1
and 2 and by `touch.spec.mjs`; not yet on a real device.

**In since 2026-12-18, fourth part (ADR-0700 section 10):** RT-11's column operations in ExGrid: Select column in
every column menu, and while touch is the input Resize by dragging and Move by dragging, which stand a column handle
whose drag resizes or moves the column through the existing notifications; a header tap keeps its meaning and a
header swipe pans. Checked by layers 1 and 2 and by `touch.spec.mjs`; not yet on a real device.

**In since 2026-12-19, fifth part (ADR-0700 section 11):** RT-6's Fill by touch, for ExGrid and ExSheet: Fill in the
Context Menu while touch is the input, the handle's drag previews the target, the lift writes nothing, and the bar's
Apply raises the one Fill Intent under the existing refusals (Source and order changes refused, never rebound); Cancel,
Escape, a contact elsewhere and an interrupted drag write nothing. Checked by layers 1 and 2 and by `touch.spec.mjs`;
not yet on a real device.

**In since 2026-12-19, sixth part (ADR-0700 section 12):** RT-9's reference selection by touch, for ExSheet and any grid
that points: the editing dialog's Select cells opens a stage of the same edit, the field keeping focus with
`inputmode="none"`; a tap points, the outline's handle extends it, a tap on another grid of the Pointing Scope writes
by key; Done returns to the edit, Cancel and Escape restore the entry text and caret (Q21). Checked by layers 1 and 2
and by `touch.spec.mjs` on the same Sheet and on `/pointing`; the keyboard's return and a real IME are the real-device
record's.

**In since 2026-12-19, seventh part (ADR-0700 section 13):** RT-10's Field List by touch, under the built-in pane,
MudBlazor, Mantine and MUI: a grip on each field and entry drags it by touch through the pane's own drag listeners,
the target and insertion mark shown as for the mouse; a lift outside the pane, a second contact or a cancelled touch
drops nothing; under 600 px the pane is a surface of its own over the report. Tap commands were already the entry
menu's. Checked by layer 2 and by `touch.spec.mjs` on the React host; the Blazor hosts and real devices are CI's and
the real-device record's.

**In since 2026-12-19, eighth part (checks on the Blazor hosts and the record):** `touch-blazor.spec.mjs` runs RT-8,
RT-13, RT-6 and RT-10 on both Blazor hosts, with a 150 ms round trip on the Server host: text typed the moment a
double tap lands goes into that edit whole and once, a cell that takes no write opens nothing, the MudBlazor Chrome's
edit frame stands inside the screen and commits through .NET, Fill's Apply writes once and .NET's Undo takes it back,
and a Field List grip drag reaches the layout .NET binds. RT-15: a grid destroyed while a frame stands stops hearing
the visual viewport (it did not). RT-19's first record, Chrome's emulation on the Server host, is
`verification/2026-12-19-linux/README.md`.

The ninth part (2026-12-19, ADR-0700 section 14) gives RT-3 its visible entry point: a button beside the
Selection, at the Focus's corner, whose tap opens the Context Menu over the Selection as it stands, and the menu's
Edit and Clear contents while touch is the input. Still open: the real-device record (RT-18).
