# What is kept of `0.4.0-rc.1`, the first candidate tagged

`0.4.0-rc.1` was tagged on `f8fa21a95a9bc13b8c0e6278a2a2d431133249f6` on 2026-12-09 and published. 0.4.0 was
not released from it: the user decided that day that it waits for the fix of issue #587, and `0.4.0-rc.2`
was cut over that fix. The Definition of Done had been read against `0.4.0-rc.1` that evening, in pull
request #588, which was closed without a merge and signs nothing off. [`../results.md`](../results.md) says
why under its first heading. Three things of that candidate are kept here, as the record made at
`0.4.0-rc.2`'s commit kept them, because Step 6 reads what they showed. This file was written for that
record, where X was `0.4.0-rc.2`'s commit, `e3f4e6c3`; it names that commit here, and X in the rest of this
directory is `0.4.0-rc.3`'s:

- [`record/`](record/) is from #588's record, as it was made at `f8fa21a9` on 2026-12-09: its CoreCLR log
  (to 20:02 UTC), its browser and circuit measurements and its PF-8 (from 20:03 to 20:22), on a machine up
  from 19:46 UTC, an Intel Xeon @ 2.30 GHz with four processors; and `layer3/jobs.md`, the jobs of its
  release run, [48390132916](https://github.com/AkiraMisawa/ex-grid/actions/runs/48390132916), which the
  record at `0.4.0-rc.2`'s commit set the jobs of that candidate's run against. The logs that file links are
  not kept.
- [`again/`](again/) is that commit measured again beside `0.4.0-rc.2`'s tree, on 2026-12-09 from 23:36 to
  23:57 UTC: a worktree at `f8fa21a9`, `npm ci`, the DemoHost and Bench.Client published and Bench.React built
  as for `0.4.0-rc.2`, and the browser and circuit measurements and PF-8 run by the script that ran that
  candidate's, one after another. [`again/machine-measure.log`](again/machine-measure.log) holds the commit,
  the machine's start (23:33 UTC) and its processor. `again/metrics.json` is the four runs' records merged by
  key. CoreCLR was not run again: no C# file differs between this commit and `0.4.0-rc.2`'s.
- [`again2/`](again2/) is that commit's PF-8 once more, on 2026-12-10 from 01:44 to 01:58 UTC, after
  `0.4.0-rc.2`'s two runs of it and on the start of the machine they ran on (00:53 UTC;
  [`again2/machine-measure.log`](again2/machine-measure.log)): the worktree's Bench.React built and its
  Bench.Client published afresh, by the same script. Its files were written outside the repository and copied
  here, as their run logs' paths show. The grid's scenario was then run for this commit and for
  `0.4.0-rc.2`'s in turn; those runs are in
  [`../rc-2/record/measure/pf8/turns/`](../rc-2/record/measure/pf8/turns/).

Observational: recorded, never gated (Definition of Done §1, §22 Step 6).
