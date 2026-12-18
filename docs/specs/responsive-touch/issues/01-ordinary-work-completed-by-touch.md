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
responsive sizing, not touch support, and the products' Overview pages say so. And, since 2026-12-18
(issue #658), a long press by touch opens the Context Menu, iOS included, in all three products, which ExGrid draws
(ADR-0036's note of that day): RT-3's long press, not yet its visible entry point, and not yet run on a real device.
