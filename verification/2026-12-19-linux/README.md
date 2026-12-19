# RT-19: what touch costs, beside the mouse and the wheel

Date: 2026-12-19 (UTC). Observational: recorded, never gated (Definition of Done §1, §34 RT-19). The readings are
[`metrics.json`](metrics.json) under `chrome` → `RT-19`, written by `tests/browser/measure-touch.spec.mjs`.

## Method

- **Code**: branch `touch-pr5` at `f7a06d1c` (main `9a3b61ba` with touch parts 4 and 5).
- **Machine**: a cloud container, Intel Xeon @ 2.30 GHz, 4 vCPUs, Ubuntu 24.04.5 LTS, Linux 6.18. The .NET SDK is
  11.0.100-rc.1 through nix, and the hosts are `net10.0`, published with `dotnet publish -c Release`
  (`EXGRID_HOSTS`). Node 26.12.1, Playwright 1.65.2, Chrome for Testing 158.0.8127.88 as `chrome`, headless.
- **Host and page**: the Blazor Server host, `/virtual` (a fetched source of a hundred thousand rows, 480 px Viewport).
  The round trip is 0 and then 150 ms, injected by the latency proxy.
- **Device**: Chrome's touch emulation (`hasTouch`, an 800 × 900 window), driven with `Input.dispatchTouchEvent`. It
  is not a phone: a phone's own figures are the real-device record's (RT-18).
- **Run**: `EXGRID_HOSTING=server EXGRID_MEASURE=touch npx playwright test measure-touch.spec.mjs --project=chrome`.
  For each round trip and input, a fresh context makes these readings:
  - **The pan**: three seconds of strokes. With touch, a finger is dragged up the Viewport in 12 moves. With the mouse,
    the wheel turns the same distance in 12 steps.
  - **During the pan**: WebSocket frames per second each way, the gaps between animation frames, the long tasks, and
    the rows in the DOM afterwards.
  - **The selection**: one tap or one click on a cell in view. The readings are the frames it sent and the time from
    the lift (or release) to the Focus standing on that cell, read in the page's own clock.

## Readings

| Round trip | Input | Frames sent / received per s, pan | Frame gap median / p95 (ms) | Long tasks | Rows in DOM | Selection frames sent | Lift to Focus (ms) |
|---|---|---|---|---|---|---|---|
| 0 ms | touch | 44 / 45 | 17 / 17 | 0 | 20 | 0 | 7 |
| 0 ms | mouse | 68 / 69 | 17 / 17 | 0 | 20 | 0 | 3 |
| 150 ms | touch | 44 / 44 | 17 / 17 | 0 | 20 | 0 | 19 |
| 150 ms | mouse | 65 / 60 | 17 / 17 | 0 | 20 | 0 | 3 |

## What they say

- **A touch pan costs no more than the wheel.** It sent fewer circuit frames per second than the wheel did over the
  same distance: the browser's own pan scrolls, and the grid asks the source for rows as it does for any scroll. No
  frame took longer than a frame's time (p95 17 ms) and no long task ran. The DOM held 20 rows either way: the
  virtualised DOM is bounded under touch as under the mouse (RT-17).
- **A tap or a click sends nothing to .NET.** The Selection is the Script Core's, and nothing per cell or per
  selection crosses the circuit (RT-16, RT-17).
- **A tap's Focus stands a few milliseconds after the click's would.** That is 7 ms against 3 ms at no round trip.
  The tap goes through its compatibility events, which the touch path reads after the lift. At 150 ms the tap read 19 ms
  with no frame sent, so the difference is the page's own scheduling in this run, not the circuit. One reading each:
  this is a record, not a speed claim.
- **Before and after.** Touch had no path of its own before 0.6.0 (a tap was the browser's emulated mouse). The mouse
  and wheel rows above are the same build's existing path, which touch's code leaves as it was. Earlier SRV-6 readings
  of the mouse path are in the sign-off records (`2026-12-16-linux-signoff/measure`).
