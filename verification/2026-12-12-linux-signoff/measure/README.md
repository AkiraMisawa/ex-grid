# The browser and circuit measurements for the 0.4.0 sign-off

Date: 2026-12-12 and 2026-12-13 (UTC). Steps 0 to 3, 5 and the CoreCLR measurements from 00:36 on the 13th, on the
start of the machine of that time; the browser and the circuit from 01:23 to 01:36, PF-8 from 01:08 to 01:23;
`0.4.0-rc.2`'s code measured beside them from 01:44 ([`../rc-2-code/`](../rc-2-code/README.md)); PF-8 for X again
at 02:10 and for that code again at 02:25. The code measured is `788a5300`, `v0.4.0-rc.3`'s commit, X.
Observational: recorded, never gated (Definition of Done §1, §22 Step 6). What the numbers say is in
[`../results.md`](../results.md), Step 6.

## Method

- **Machine**: a cloud container, Intel Xeon @ 2.10 GHz, 4 vCPUs, 15 GiB, up from 00:36 UTC on the 13th
  ([`../machine.log`](../machine.log), [`machine-measure.log`](machine-measure.log)); Ubuntu 24.04.5 LTS,
  Linux 6.18; .NET SDK 11.0.100-rc.1 through nix, the .NET 10.0.12 runtime for the hosts, which stay `net10.0`;
  Node 26.12.1; Playwright 1.62.1 driving Chrome for Testing 158.0.8127.88 as `chrome`, headed under xvfb at
  2560×1600. 0.3.0's record ran on Chrome for Testing 153.0.8010.12. Each measurement ran alone, one after
  another from one script; the session read and wrote files between runs, and while PF-8's second run for X was
  going it also ran a few short scripts (the counts of tests, a `git diff`), which that run's numbers may carry.
- **The hosts are run as published.** SDK 11's `dotnet run` apphost does not start in this container (the nix
  glibc lacks `GLIBC_ABI_GNU2_TLS`), which stopped the first attempt's four measurements at 00:56 on the 13th. They were made again at 01:23, and once more
  at 01:30 because the first of those runs wrote its records under a date the script did not look in; only the
  last run's are kept (PF-8's first run, from the first attempt, is kept, since it ran as it was meant to). So the demo API, the Server host and the
  generator of the CSV are published or built in Release and started as `dotnet <dll>`; the Server host's runs
  take them through `EXGRID_HOSTS` (`tests/browser/playwright.config.mjs`), as CI's full run does. The earlier
  records started them with `dotnet run`, in Debug for the Server host; a comparison with 0.3.0's record
  therefore also differs in that, and the two codes measured here are both run this way.
- **PV-21, DA-17 and LV-15**: the DemoHost published in Release as WebAssembly, trimmed, without AOT
  ([`pv21/publish.log`](pv21/publish.log)), served by `tests/browser/static-host.mjs` on port 5440
  ([`pv21/static.log`](pv21/static.log)); the demo API published in Release on 8440 with
  `EXGRID_DEMO_TRADES=1000000` ([`pv21/api-build.log`](pv21/api-build.log), [`pv21/api.log`](pv21/api.log)).
  The CSV is the page's own export of a million trades, written by `DemoCsv.TradeExportFileAsync`
  ([`pv21/csvgen.log`](pv21/csvgen.log)). `EXGRID_MEASURE=pivot EXGRID_MEASURE_CSV=… npx playwright test
  --project=chrome measure-pivot.spec.mjs`, all seven tests passed as committed ([`pv21/run.log`](pv21/run.log));
  then `EXGRID_MEASURE=live … measure-live.spec.mjs` against the same two processes
  ([`lv15/run.log`](lv15/run.log)).
- **SRV-6 and SH-19 on a circuit**: on the Server host, published, `EXGRID_HOSTING=server`, port 5498:
  [`measure-server.log`](measure-server.log) (`EXGRID_MEASURE=pointer`, `measure.spec.mjs`) and
  [`measure-sheet.log`](measure-sheet.log) (`EXGRID_MEASURE=sheet`, `measure-sheet.spec.mjs`).
- **[`metrics.json`](metrics.json)** is the four runs' records in one file: the suite writes one per run, and
  each was moved here and merged by key, none overwriting another.
- **PF-8**: `spikes/render-bench/tools/cdp-core.mjs` against Bench.React built by Vite and served by
  `vite preview` on 5496 (`script-react`, scenarios grid and template), and against Bench.Client published in
  Release and served by `tools/serve-published.mjs` on 5495 (`script-blazor-wasm-published`, every scenario).
  Both ran in `/usr/bin/google-chrome --headless=new` on CDP port 9333, five rounds each, one arm at a time.
  [`pf8/`](pf8/) is X's first run and [`pf8/again/`](pf8/again/) its second.
  [`pf8/summary.txt`](pf8/summary.txt) is `tools/summarize-core.mjs` over 0.3.0's two files
  (`../../2026-11-13-linux-signoff/measure/pf8/`) and X's first two, 0.3.0 first;
  [`pf8/summary-runs.txt`](pf8/summary-runs.txt) is the same over four runs in the order they were made: X,
  `0.4.0-rc.2`'s code ([`../rc-2-code/pf8/run1/`](../rc-2-code/pf8/run1/)), X again, and that code again
  ([`../rc-2-code/pf8/run2/`](../rc-2-code/pf8/run2/)), the React arm's file first in each pair.
- **MEM-7, PV-48 and LV-23** were not run. Their harnesses measured the C# core's render and the report
  Window path, both since removed. `../results.md` says so in Step 6.
