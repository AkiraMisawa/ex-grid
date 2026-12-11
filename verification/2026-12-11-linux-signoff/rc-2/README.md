# What is kept of `0.4.0-rc.2`, the candidate before the one signed off

`0.4.0-rc.2` was tagged on `e3f4e6c38c3a38288cbbdf061140e7bce64d75a9` on 2026-12-10 and published. The
Definition of Done was read against it that night, in pull request #591, with no MUST failing. 0.4.0 was not
released from it: an advisory published four hours after its packages stopped the repository's own restore,
what mends a restore cannot ride on a candidate's commit, and the user then decided that 0.4.0 also ships
with the answers to four issues that record had left unjudged. `0.4.0-rc.3` was cut over both, and #591 was
closed without a merge and signs nothing off. [`../results.md`](../results.md) says why under its first
heading. Three things of that candidate are kept here, because Step 6 of the record reads them:

- [`record/`](record/) is from #591's record, as it was made at `e3f4e6c3` on 2026-12-10: its CoreCLR log (to
  01:08 UTC), its browser and circuit measurements (01:09 to 01:14), its PF-8, run twice (01:15 to 01:43), and
  PF-8's grid scenario for that commit and for `0.4.0-rc.1`'s in turn (01:59 to 02:38), on a machine up from
  00:53 UTC, an Intel Xeon @ 2.30 GHz with four processors ([`record/machine.log`](record/machine.log),
  [`record/measure/README.md`](record/measure/README.md)); and `layer3/jobs.md`, the jobs of its release run,
  [48443801688](https://github.com/AkiraMisawa/ex-grid/actions/runs/48443801688), which Step 4 sets the jobs
  of `0.4.0-rc.3`'s run against. The logs that file links are not kept, and neither are the folders that
  record itself kept from before its commit: they are here beside this one, as they were
  ([`../first-cut/`](../first-cut/), [`../rc-1/`](../rc-1/README.md)), and
  [`record/before-tag/`](record/before-tag/README.md) is that commit's tree measured before its tag.
- [`again/`](again/) is that commit's code measured again beside X's tree, on 2026-12-11 from 00:03 to 00:28
  UTC: a worktree at `e3f4e6c3` with the one item #596 added to `dotnet/Directory.Build.props`, without which
  nothing restores since the advisory, `npm ci`, the DemoHost and Bench.Client published and Bench.React built
  as for X, and the browser and circuit measurements and PF-8 run by the script that ran X's, one after
  another. [`again/machine-measure.log`](again/machine-measure.log) holds the commit, the machine's start
  (23:51 UTC on 2026-12-10) and its processor, an Intel Xeon @ 2.10 GHz this time. `again/metrics.json` is the
  four runs' records merged by key. CoreCLR was not run again: of the four
  projects it measures, X differs from this commit by their READMEs and by two entries added to
  ExPivot.Engine's table of words, so X's own runs measure this commit's C#.
- [`again2/`](again2/) is the same worktree measured once more by the same script, on 2026-12-11 from 11:07 to
  11:29 UTC, straight after X's own run and on the start of the machine X ran on, 10:24 UTC
  ([`again2/machine-measure.log`](again2/machine-measure.log)).

The files under `record/` are as that record held them, so a relative link inside one of them was written for
that record's own folder and may not resolve here.

Observational: recorded, never gated (Definition of Done §1, §22 Step 6).
