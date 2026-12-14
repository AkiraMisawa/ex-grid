# The browser and circuit measurements of the first cut of 0.4.0-rc.1

Date: 2026-12-08 and 2026-12-09 (UTC). The code measured is `0022f48b`, the first cut of `0.4.0-rc.1`, which
was never tagged, and beside it `fb7b872a`, 0.3.0's. **In this file and in [`../step6.md`](../step6.md) "X" is
that first cut.** The candidate signed off is the third cut, `e3f4e6c3`, `0.4.0-rc.2`, measured in
[`../../measure/`](../../measure/); the second, `f8fa21a9`, is in [`../../rc-1/`](../../rc-1/README.md).
Observational: recorded, never gated (Definition of Done §1, §22 Step 6). What these numbers say is in
[`../step6.md`](../step6.md), and what the candidate's record makes of them in
[`../../results.md`](../../results.md), Step 6.

## Method

- **Machine**: a cloud container, Intel Xeon @ 2.10 GHz (the name 0.3.0's record gives; no log of these runs
  holds the processor's name, and the machines the second and third cuts were measured on name a Xeon @ 2.30 GHz), 4 vCPUs,
  15 GiB; Ubuntu 24.04.5 LTS, Linux 6.18; .NET SDK 10.0.203 through nix, runtime 10.0.7; Node 26.12.1; Playwright 1.62.1 driving Chrome for Testing
  158.0.8127.88 as `chrome`, headed under xvfb at 2560×1600. 0.3.0's record ran on Chrome for Testing
  153.0.8010.12. Each measurement ran alone, one after another from one script; beside it this session only
  read and wrote files.
- **X first, once, as every record before this one.** [`metrics.json`](metrics.json),
  [`../measure-coreclr.log`](../measure-coreclr.log) and [`pf8/`](pf8/) are that first run, and the tables of
  `../step6.md` call it X.
- **Then an A/B in this container** ([`ab/`](ab/)), because the first run read slower than 0.3.0's record and
  the code under most of the numbers had changed. 0.3.0's code is a git worktree at `fb7b872a`
  ([`ab/worktree.log`](ab/worktree.log)), with its own `npm ci`, built and published by the commands X was
  ([`ab/publish-0.3.0.log`](ab/publish-0.3.0.log)). Each measurement was run for 0.3.0's code and then for X
  again, one process at a time, against the same demo API data directory and the same CSV. A file named
  `0.3.0-…` or `…-0.3.0…` is 0.3.0's code; `x-again-…`, `x-run3-…` and `…-x-…` are X's later runs.
  - CoreCLR, the ten explicit measurements: `ab/coreclr-0.3.0.log`, `ab/coreclr-x-again.log`.
  - SH-19's class alone, twice more for each: `ab/sh19-0.3.0-run2.log`, `-run3.log`, `ab/sh19-x-run3.log`,
    `-run4.log`. Its test of the three edits alone (`-method` naming it), the two codes in turn:
    `ab/sh19-edits-alone-x-1.log`, `-0.3.0-2.log`, `-x-3.log`, `-0.3.0-4.log`. Two earlier runs of each were
    read and their logs lost when the container restarted; `../step6.md` gives their medians and says so.
  - The Arrow round trip alone, the two codes in turn, three times each: `ab/arrow-alone-0.3.0-{1,2,3}.log`,
    `ab/arrow-alone-x-{1,2,3}.log`.
  - PV-21 and DA-17 in the browser, twice for 0.3.0's code and twice more for X: `ab/0.3.0-…`,
    `ab/0.3.0-run2-…`, `ab/x-again-…`, `ab/x-run3-…`, each with its `-pivot.log`, `-api.log`, `-static.log` and
    `-metrics.json`.
  - LV-15, SRV-6 and SH-19's completion, once for 0.3.0's code and once more for X: `ab/0.3.0-live…`,
    `-server…`, `-sheet…` and `ab/x-again-live…`, `-server…`, `-sheet…`, each with its log and
    `-metrics.json`.
  - PF-8, once for 0.3.0's code and once more for X: `ab/pf8-0.3.0/`, `ab/pf8-x-again/`.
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
- **[`metrics.json`](metrics.json)** is the first run's four records in one file: the suite writes one per run,
  and each was moved here and merged by key, none overwriting another.
- **PF-8**: `spikes/render-bench/tools/cdp-core.mjs` against Bench.React built by Vite and served by
  `vite preview` on 5496 (`script-react`, scenarios grid and template), and against Bench.Client published in
  Release and served by `tools/serve-published.mjs` on 5495 (`script-blazor-wasm-published`, every scenario).
  Both ran in `/usr/bin/google-chrome --headless=new` on CDP port 9333, five rounds each, one arm at a time.
  [`pf8/summary.txt`](pf8/summary.txt) is `tools/summarize-core.mjs` over 0.3.0's two files
  (`../../../2026-11-13-linux-signoff/measure/pf8/`) and X's two, 0.3.0 first;
  [`ab/pf8-summary.txt`](ab/pf8-summary.txt) is the same over 0.3.0's code in this container and X's second
  run, 0.3.0's code first.
- **MEM-7, PV-48 and LV-23** were not run. Their harnesses measured the C# core's render and the report
  Window path, both since removed. `../step6.md` says so in Step 6.
