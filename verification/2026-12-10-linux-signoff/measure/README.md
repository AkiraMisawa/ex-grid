# The browser and circuit measurements for the 0.4.0 sign-off

Date: 2026-12-10 (UTC): CoreCLR to 01:08, the browser and the circuit from 01:09 to 01:14, PF-8 from 01:15
to 01:29, PF-8 again from 01:29 to 01:43, and PF-8's grid scenario for X and for the code before it in turn
from 01:59 to 02:38. The code measured is `e3f4e6c3`, `v0.4.0-rc.2`'s commit, X. Observational: recorded,
never gated (Definition of Done §1, §22 Step 6). What the numbers say is in [`../results.md`](../results.md),
Step 6.

## Method

- **Machine**: a cloud container, Intel Xeon @ 2.30 GHz, 4 vCPUs, 15 GiB, up from 00:53 UTC that day
  ([`../machine.log`](../machine.log), [`machine-measure.log`](machine-measure.log)); Ubuntu 24.04.5 LTS,
  Linux 6.18; .NET SDK 10.0.203 through nix, runtime 10.0.7; Node 26.12.1; Playwright 1.62.1 driving Chrome
  for Testing 158.0.8127.88 as `chrome`, headed under xvfb at 2560×1600. 0.3.0's record ran on Chrome for
  Testing 153.0.8010.12. Each measurement ran alone, one after another from one script; beside it this
  session read and wrote files and asked GitHub for the release run's state.
- **X once, and its PF-8 twice.** [`metrics.json`](metrics.json),
  [`../measure-coreclr.log`](../measure-coreclr.log) and [`pf8/`](pf8/) are one run, the first after the
  machine started. [`pf8/again/`](pf8/again/) is PF-8 run again as soon as that run ended, Bench.React built
  and Bench.Client published afresh from the same commit; its files were written outside the repository and
  copied here, as its run logs' paths show.
- **The code before X, and X's tree, measured beside it.** X is `0.4.0-rc.1`'s commit, `f8fa21a9`, with one
  file of a product changed, the grid's view (#589). In the two hours before X's run the same script
  measured X's tree at the head of the cut's pull request ([`../before-tag/`](../before-tag/README.md)), and
  then `0.4.0-rc.1`'s code in a worktree ([`../rc-1/again/`](../rc-1/README.md)), each on a start of the
  machine of its own or shared with the other, as those folders' readmes say. After X's two runs of PF-8 the
  worktree's PF-8 was run once more, on X's start of the machine
  ([`../rc-1/again2/`](../rc-1/README.md)). `0.4.0-rc.1`'s own record of
  2026-12-09 is [`../rc-1/record/`](../rc-1/README.md), and the first cut's comparison with 0.3.0's code is
  [`../first-cut/`](../first-cut/measure/README.md).
- **PV-21, DA-17 and LV-15**: the DemoHost published in Release as WebAssembly, trimmed, without AOT
  ([`pv21/publish.log`](pv21/publish.log)), and served by `tests/browser/static-host.mjs` on port 5440
  ([`pv21/static.log`](pv21/static.log)); the demo API in Release on 8440 with `EXGRID_DEMO_TRADES=1000000`
  ([`pv21/api-build.log`](pv21/api-build.log), [`pv21/api.log`](pv21/api.log)). The CSV is the page's own
  export of a million trades, 94,055,079 bytes (89.7 MiB), written by `DemoCsv.TradeExportFileAsync`
  ([`pv21/csvgen.log`](pv21/csvgen.log)).
  `EXGRID_MEASURE=pivot EXGRID_MEASURE_CSV=… npx playwright test --project=chrome measure-pivot.spec.mjs`, all
  seven tests passed as committed ([`pv21/run.log`](pv21/run.log)); then `EXGRID_MEASURE=live …
  measure-live.spec.mjs` against the same two processes ([`lv15/run.log`](lv15/run.log)), so `pv21/api.log` and
  `pv21/static.log` are LV-15's too.
- **SRV-6 and SH-19 on a circuit**: on the Server host the suite starts, `EXGRID_HOSTING=server`, port 5498:
  [`measure-server.log`](measure-server.log) (`EXGRID_MEASURE=pointer`, `measure.spec.mjs`) and
  [`measure-sheet.log`](measure-sheet.log) (`EXGRID_MEASURE=sheet`, `measure-sheet.spec.mjs`).
- **[`metrics.json`](metrics.json)** is the four runs' records in one file: the suite writes one per run, and
  each was moved here and merged by key, none overwriting another.
- **PF-8**: `spikes/render-bench/tools/cdp-core.mjs` against Bench.React built by Vite and served by
  `vite preview` on 5496 (`script-react`, scenarios grid and template), and against Bench.Client published in
  Release and served by `tools/serve-published.mjs` on 5495 (`script-blazor-wasm-published`, every scenario).
  Both ran in `/usr/bin/google-chrome --headless=new` on CDP port 9333, five rounds each, one arm at a time.
  [`pf8/summary.txt`](pf8/summary.txt) is `tools/summarize-core.mjs` over 0.3.0's two files
  (`../../2026-11-13-linux-signoff/measure/pf8/`) and X's two, 0.3.0 first;
  [`pf8/summary-runs.txt`](pf8/summary-runs.txt) is the same over five runs in the order they were made:
  `0.4.0-rc.1`'s code again, X's tree before the tag, X, X again and `0.4.0-rc.1`'s code once more, the React
  arm's five files first.
- **PF-8's grid scenario for the two codes in turn** ([`pf8/turns/`](pf8/turns/)): the worktree's build and
  X's served side by side, `0.4.0-rc.1`'s on the port X's run used and X's on a port of its own (5494 for
  Bench.React, 5497 for Bench.Client), one Chrome on CDP port 9333, and
  `cdp-core.mjs <address> <label> grid` run for `0.4.0-rc.1`'s code and then for X, three times over, five
  rounds a run: on React from 01:59 to 02:15 ([`pf8/turns/react/`](pf8/turns/react/)) and on Blazor
  WebAssembly from 02:15 to 02:38 ([`pf8/turns/wasm/`](pf8/turns/wasm/)). Each folder's `summary.txt`
  is `summarize-core.mjs` over its six files in the order they ran, and its `machine.log` holds the two
  commits and the machine's start. The React folder's files were written one level up and moved, as their
  run logs' paths show.
- **MEM-7, PV-48 and LV-23** were not run. Their harnesses measured the C# core's render and the report
  Window path, both since removed. `../results.md` says so in Step 6.
