# X's tree, measured before the tag

The cut of `0.4.0-rc.2` was pull request #590, and its head was `fd34b7f55fb417b1cd14330661a9d5c66a70b61f`.
That commit's tree is `994cc0995c821b0f0341627d761f9e3a1bb8afaf`, the tree of X, the squash of #590 on `main`
([`machine.log`](machine.log) and [`../machine.log`](../machine.log) each hold their commit's). While the
pull request waited, the sign-off's local steps and measurements were run at that head, on 2026-12-09 from
23:00 UTC, by the scripts that ran X's. No log here stands for a step of the record: every step was made
again at X. What is kept is what Step 6 reads beside X's numbers:

- [`measure-coreclr.log`](measure-coreclr.log): the ten explicit measurements, to 23:13 UTC.
- [`measure/`](measure/): the browser and circuit measurements, 23:14 to 23:20 UTC, with
  [`measure/metrics.json`](measure/metrics.json) their four records merged by key. The machine was up from
  22:51 UTC for these.
- [`measure/pf8/`](measure/pf8/): PF-8. The machine was started again, by itself, at 23:33 UTC, while the
  Blazor WebAssembly arm ran, and that arm's file was never written. The React arm's first file is kept
  (`20261209T232036-…`). Both arms were then run again, from 23:58 UTC on 2026-12-09 to 00:11 on 2026-12-10,
  after `0.4.0-rc.1`'s code had been measured on the same start of the machine
  ([`../rc-1/again/`](../rc-1/again/)): the other two files, and the logs here, are that run's.
  [`measure/machine-measure.log`](measure/machine-measure.log) is that run's too.

Observational: recorded, never gated (Definition of Done §1, §22 Step 6).
