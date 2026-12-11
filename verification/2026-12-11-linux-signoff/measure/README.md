# The browser and circuit measurements for the 0.4.0 sign-off

Date: 2026-12-11 (UTC): CoreCLR from 10:39 to 10:43, the browser and the circuit from 10:44 to 10:51, PF-8
from 10:51 to 11:06. The code measured is `81935b44`, `v0.4.0-rc.3`'s commit, X. Observational: recorded,
never gated (Definition of Done §1, §22 Step 6). What the numbers say is in [`../results.md`](../results.md),
Step 6.

## Method

- **Machine**: a cloud container, Intel Xeon @ 2.10 GHz, 4 vCPUs, 15 GiB, up from 10:24 UTC that day
  ([`../machine.log`](../machine.log), [`machine-measure.log`](machine-measure.log)); Ubuntu 24.04.5 LTS,
  Linux 6.18; .NET SDK 10.0.203 through nix, runtime 10.0.7; Node 26.12.1; Playwright 1.62.1 driving Chrome
  for Testing 158.0.8127.88 as `chrome`, headed under xvfb at 2560×1600. 0.3.0's record ran on Chrome for
  Testing 153.0.8010.12, and the records of `0.4.0-rc.1` and `0.4.0-rc.2` on an Intel Xeon @ 2.30 GHz. Each
  measurement ran alone, one after another from one script; beside it this session read and wrote files and
  asked GitHub for the tag.
- **X once.** [`metrics.json`](metrics.json), [`../measure-coreclr.log`](../measure-coreclr.log) and
  [`pf8/`](pf8/) are that run, the first after the machine started. After
  `0.4.0-rc.2`'s code had been measured on the same start (below), two of X's were run once more: the CoreCLR
  measurements from 11:30 to 11:34 ([`../measure-coreclr-again.log`](../measure-coreclr-again.log),
  [`../machine-coreclr-again.log`](../machine-coreclr-again.log)), and PF-8 from 11:34 to 11:49
  ([`pf8/again/`](pf8/again/)).
- **The code before X, measured beside X's.** X is `0.4.0-rc.2`'s commit, `e3f4e6c3`, with what `main` took
  since, which changes the grid's view, its columns and the React portals among what a browser runs. The same
  script measured that commit's code in a worktree twice, each time on the start of the machine one run of
  X's code was made on: before the tag, beside the head of the cut's pull request
  ([`../rc-2/again/`](../rc-2/README.md), [`../before-tag/`](../before-tag/README.md)), and straight after
  X's own run ([`../rc-2/again2/`](../rc-2/README.md)). `0.4.0-rc.2`'s own record of 2026-12-10 is
  [`../rc-2/record/`](../rc-2/README.md), `0.4.0-rc.1`'s is [`../rc-1/`](../rc-1/README.md), and the first
  cut's comparison with 0.3.0's code is [`../first-cut/`](../first-cut/measure/README.md).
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
  [`pf8/summary-runs.txt`](pf8/summary-runs.txt) is the same over the five runs of 2026-12-11 in the order they
  were made: `0.4.0-rc.2`'s code, X's code before the tag, X, `0.4.0-rc.2`'s code again, and X again, the
  React arm's files first.
- **MEM-7, PV-48 and LV-23** were not run. Their harnesses measured the C# core's render and the report
  Window path, both since removed. `../results.md` says so in Step 6.
