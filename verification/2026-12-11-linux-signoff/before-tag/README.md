# X's code, measured before the tag

The cut of `0.4.0-rc.3` was pull request #597. On 2026-12-11 from 00:29 UTC, while it waited to merge, the
sign-off's local steps and measurements were run at its head as it then stood,
`f2acd0e6812cc931a3b49b930aae59a3f896f43a`, by the scripts that ran X's ([`commit.txt`](commit.txt),
[`machine.log`](machine.log)). The pull request took one more commit before it merged, which says that .NET 11
is not supported yet and adds one assertion to a test: X's tree differs from that head's in seventeen files,
all of them documents, READMEs, three pages of the Docs Site and `packages/blazor/test/bridge.test.ts`. No
file a measurement builds or runs is among them, so what was measured here is X's code.

No log here stands for a step of the record: every step was made again at X. What is kept is what Step 6
reads beside X's numbers:

- [`measure-coreclr.log`](measure-coreclr.log): the ten explicit measurements, to 00:45 UTC.
- [`measure/`](measure/): the browser and circuit measurements, 00:46 to 00:52 UTC, with
  [`measure/metrics.json`](measure/metrics.json) their four records merged by key, and
  [`measure/pf8/`](measure/pf8/), PF-8, 00:52 to 01:06.

The machine was up from 23:51 UTC on 2026-12-10 for all of it, an Intel Xeon @ 2.10 GHz with four processors,
and `0.4.0-rc.2`'s code had been measured on that start just before, from 00:03 to 00:28
([`../rc-2/again/`](../rc-2/README.md)).

Observational: recorded, never gated (Definition of Done §1, §22 Step 6).
