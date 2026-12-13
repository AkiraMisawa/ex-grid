# `0.4.0-rc.2`'s code measured beside X's

The same measurements as [`../measure/`](../measure/README.md), run for `0.4.0-rc.2`'s commit (`e3f4e6c3`, a
worktree, with the one line #596 added to `dotnet/Directory.Build.props` without which nothing restores) in the
same container and on the same start of the machine as X's (up from 00:36 UTC on 2026-12-13, Intel Xeon @
2.10 GHz), one after the other and never at once, so that a difference between the two codes is not a difference
between machines. The worktree builds in its own flake: .NET SDK 10.0.203 and runtime 10.0.7, where X's
tree builds with SDK 11.0.100-rc.1 and runs its hosts on 10.0.12. Both are measured here as published hosts
started as `dotnet <dll>`.

- [`measure/`](measure/): PV-21, DA-17, LV-15 (`pv21/`, `lv15/`), and SRV-6 and SH-19 on a circuit
  (`measure-server.log`, `measure-sheet.log`), with [`metrics.json`](measure/metrics.json), from 01:44.
- [`pf8/run1/`](pf8/run1/) from 01:44 and [`pf8/run2/`](pf8/run2/) from 02:25: PF-8, which X's own two runs
  ([`../measure/pf8/`](../measure/pf8/), [`../measure/pf8/again/`](../measure/pf8/again/)) alternate with.
- [`coreclr/measure-coreclr.log`](coreclr/measure-coreclr.log): the ten explicit CoreCLR measurements for this
  code, from 02:00, and X's own once more after it ([`../measure-coreclr-again.log`](../measure-coreclr-again.log),
  [`../machine-coreclr-again.log`](../machine-coreclr-again.log)). The code before X reads its edit to O5000
  at 16.4 ms and X 37.9 and 39.9: the order the class's tests run in differs between the two builds, as
  `../results.md` says in Step 6.
- [`sheet-circuit/`](sheet-circuit/): SH-19's completion on a circuit, X and this code in turn, three runs each
  (`x1`, `o1`, `x2`, `o2`, `x3`, `o3`, in that order; `x` is X and `o` this code), from 02:41. `progress.txt` holds the times.
