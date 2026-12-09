# The browser and circuit measurements for the 0.4.0 sign-off

Date: 2026-12-09 (UTC): CoreCLR to 20:02, the browser and the circuit from 20:03 to 20:22. The code measured
is `f8fa21a9`, `v0.4.0-rc.1`'s commit, X. Observational: recorded, never gated (Definition of Done §1, §22
Step 6). What the numbers say is in [`../results.md`](../results.md), Step 6.

## Method

- **Machine**: a cloud container, Intel Xeon @ 2.30 GHz, 4 vCPUs, 15 GiB, up from 19:46 UTC that day; Ubuntu
  24.04.5 LTS, Linux 6.18; .NET SDK 10.0.203 through nix, runtime 10.0.7; Node 26.12.1; Playwright 1.62.1
  driving Chrome for Testing 158.0.8127.88 as `chrome`, headed under xvfb at 2560×1600. 0.3.0's record ran on
  Chrome for Testing 153.0.8010.12. Each measurement ran alone, one after another from one script; beside it
  this session read and wrote files and asked GitHub for the release run's state.
- **X once, as every record before the first cut's.** [`metrics.json`](metrics.json),
  [`../measure-coreclr.log`](../measure-coreclr.log) and [`pf8/`](pf8/) are that run.
- **No A/B at X.** The candidate was cut twice. The first cut, `0022f48b`, was measured on 2026-12-08 beside
  0.3.0's code, `fb7b872a`, each measurement run for the two codes in turn: its files and its own readme are
  [`../first-cut/measure/`](../first-cut/measure/README.md), and what it read is
  [`../first-cut/step6.md`](../first-cut/step6.md). X is that commit with #585, which changes how
  ExGrid.Data.Xlsx opens the parts of an `.xlsx` and nothing a measurement here runs, so the A/B was not run
  again. It was not run on this machine: the session's container was started again before X's runs, and no
  log of the first cut's holds its processor's name. `../results.md` therefore sets X against 0.3.0's record,
  and reads the A/B for what it says of the code.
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
  (`../../2026-11-13-linux-signoff/measure/pf8/`) and X's two, 0.3.0 first.
- **MEM-7, PV-48 and LV-23** were not run. Their harnesses measured the C# core's render and the report
  Window path, both since removed. `../results.md` says so in Step 6.
