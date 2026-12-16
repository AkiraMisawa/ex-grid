# The browser and circuit measurements for the 0.5.0 sign-off

Date: 2026-12-16 (UTC), on the start of the machine of 00:10:39 that day. X's browser and circuit
measurements from 00:28 to 00:34, PF-8 from 00:34 to 00:48; 0.4.0's code, `788a5300`, measured beside them from
00:48 ([`../v0.4.0-code/`](../v0.4.0-code/README.md)); X's CoreCLR measurements again at 01:12, PF-8 for X again at
01:16 and for 0.4.0's code again at 01:30; LV-15 alone, the two codes in turn, three times each, from 01:45. The
code measured is #646's head, `f2a68a1e`, whose tree is X's (`c1c79766`; the results, at the head). Observational:
recorded, never gated (Definition of Done §1, §22 Step 6). What the numbers say is in
[`../results.md`](../results.md), Step 6.

## Method

As 0.4.0's record ([`../../2026-12-12-linux-signoff/measure/README.md`](../../2026-12-12-linux-signoff/measure/README.md)),
by `measure6.sh` (`prepare`, `run`, `pf8`), whose steps are those of 0.4.0's script:

- **Machine**: a cloud container, Intel Xeon @ 2.10 GHz, 4 vCPUs, up from 00:10:39 UTC
  ([`machine-measure.log`](machine-measure.log)); Ubuntu 24.04.5 LTS, Linux 6.18; .NET SDK 11.0.100-rc.1 through
  nix, the .NET 10.0.12 runtime for the hosts, which stay `net10.0`; Node 26.12.1; Playwright 1.62.1 driving
  Chrome for Testing 158.0.8127.88 as `chrome`, headed under xvfb at 2560×1600. Each measurement ran alone, one
  after another from one script. While PF-8's second run of 0.4.0's code was going, the session read the release
  run's job logs through GitHub's API and counted them, which that run's numbers may carry.
- **The hosts are run as published**, `dotnet <dll>`, as in 0.4.0's record: the demo API, the Server host and
  the generator of the CSV are published or built in Release; the Server host's runs take them through
  `EXGRID_HOSTS`.
- **PV-21, DA-17 and LV-15**: the DemoHost published in Release as WebAssembly, trimmed, without AOT
  ([`pv21/publish.log`](pv21/publish.log)), served by `tests/browser/static-host.mjs` on port 5440; the demo API
  on 8440 with `EXGRID_DEMO_TRADES=1000000`. The CSV is the page's own export of a million trades
  ([`pv21/csvgen.log`](pv21/csvgen.log)). `measure-pivot.spec.mjs`, all seven tests passed with #646's correction
  of the report's row count ([`pv21/run.log`](pv21/run.log)); then `measure-live.spec.mjs`
  ([`lv15/run.log`](lv15/run.log)). LV-15 was run alone three more times, each with its hosts started afresh,
  X and 0.4.0's code in turn (`lv15/again-<n>.log`, `again-<n>-metrics.json`).
- **SRV-6 and SH-19 on a circuit**: on the Server host, published, port 5498:
  [`measure-server.log`](measure-server.log) and [`measure-sheet.log`](measure-sheet.log).
- **[`metrics.json`](metrics.json)** is the four runs' records in one file, merged by key, none overwriting
  another. The suite writes one per run into `verification/<day>-linux/`; each was moved out before the next run.
- **PF-8**: `spikes/render-bench/tools/cdp-core.mjs` against Bench.React built by Vite and served by
  `vite preview` on 5496 (`script-react`, grid and template), and against Bench.Client published in Release and
  served by `tools/serve-published.mjs` on 5495 (`script-blazor-wasm-published`, every scenario), in
  `/usr/bin/google-chrome --headless=new` on CDP port 9333, five rounds each, one arm at a time, with #646's
  correction of the driver's Focus (`core-bench.js` reads the grid element). [`pf8/`](pf8/) is X's first run and
  [`pf8/again/`](pf8/again/) its second. [`pf8/summary.txt`](pf8/summary.txt) is `tools/summarize-core.mjs`
  over 0.4.0's record's two files and X's first two, 0.4.0 first; [`pf8/summary-runs.txt`](pf8/summary-runs.txt)
  is the same over four runs in the order they were made: X, 0.4.0's code
  ([`../v0.4.0-code/measure/pf8/run1/`](../v0.4.0-code/measure/pf8/run1/)), X again, and that code again
  ([`../v0.4.0-code/measure/pf8/run2/`](../v0.4.0-code/measure/pf8/run2/)), the React arm's file first in each pair.
- **MEM-7, PV-48 and LV-23** were not run, as in 0.4.0's record: their harnesses measured the C# core's render and
  the report Window path, both since removed.
