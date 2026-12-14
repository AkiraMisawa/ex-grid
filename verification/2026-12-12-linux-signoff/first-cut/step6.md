# Step 6 as the first cut's record read it

This is Step 6 of the record drafted for the first cut of `0.4.0-rc.1`, `0022f48b`, on 2026-12-08 and
2026-12-09 (UTC), kept word for word but for the paths of its links. That commit was never tagged; the candidate signed off is the third cut,
`e3f4e6c3`, `0.4.0-rc.2`, and its record is [`../results.md`](../results.md). **In this file "X" is the first cut**, and a
path beginning `measure/` or `measure-coreclr.log` is under this directory. Nothing here is a verdict on the
candidate: it is the evidence of the A/B that `../results.md` reads its own numbers against.

## Step 6 — Observational numbers

Every number below is OBSERVATIONAL: recorded, never gated. A move more than 20% gets its sentence, as Step 6
asks.

**How the comparison is made, and what is new in it.** The previous verification directory is 0.3.0's,
[`../../2026-11-13-linux-signoff`](../../2026-11-13-linux-signoff/results.md), measured 25 days before X in another
cloud container of the same kind, on Chrome for Testing 153 where this one has 158. Each number was measured at
X and set against that record's, as before. The first run at X read slower than 0.3.0's record nearly
throughout, and this time the code under most of the numbers did change: the data packages read a culture from
the Culture Table (ADR-0510, ADR-0511), the sheet engine and the pivot engine format through it, and ExGrid's
Script Core draws a message and asks an element's interfaces differently (#580, #581). So a move could not be
called the container's by reasoning, as 0.3.0's record called its own. **0.3.0's code was measured again in
this container**: a worktree at `fb7b872a`, built and published as X was, each measurement run for it and for
X in turn, on the same Chrome, with the same demo API data and the same CSV. Its logs and metrics are in
[`measure/ab/`](measure/ab/), and [`measure/README.md`](measure/README.md) says how each was run. What it
shows:

- **This container reads slower than 0.3.0's, on 0.3.0's own code**: by 4–44% in CoreCLR (the CSV read 423 ms
  against that record's 400, a full recalculation 1,165 against 902, an edit to A1 107.5 against 74.8) and by
  about as much in the browser's slower readings.
- **No reading sets X's code apart from 0.3.0's.** For every number the runs of the two codes in this
  container overlap, or X's is the quicker, with the two exceptions looked into below (SH-19's edit to O5000,
  which is the order its class's tests run in, and the Arrow file's reads, which run to run are
  the same for both).
- **The first run at X was the slow one of X's own.** The record's tables keep that first run as X's number,
  as every record before it did, and give the later runs beside it where they bear on a move.

So every move against 0.3.0's record below is read as the container's or as one run's spread, and none is
called the code's.

**CoreCLR**: [`measure-coreclr.log`](measure-coreclr.log), the ten explicit measurements (PV-21's four,
DA-17's two, ADR-0065's one, SH-19's three) in a Release build, exit 0. Medians: 0.3.0's record; 0.3.0's code
in this container ([`measure/ab/coreclr-0.3.0.log`](measure/ab/coreclr-0.3.0.log)); X, the first run; and X
again after it ([`measure/ab/coreclr-x-again.log`](measure/ab/coreclr-x-again.log)):

| Number | 0.3.0's record | 0.3.0's code, here | X | X again |
|---|---|---|---|---|
| DA-17, a million rows read from a CSV in memory, keyed / from a file, ms | 400 / 399 | 423 / 426 | 427 / 414 | 431 / 427 |
| DA-17, a million records built from objects, keyed / no key, ms | 255 / 245 | 300 / 277 | 307 / 306 | 303 / 295 |
| ADR-0065, a million trades to Arrow and back: write / read from memory / read from a stream, ms | 116 / 209 / 266 | 148 / 241 / 257 | 170 / 268 / 305 | 158 / 277 / 359 |
| PV-21, a million records asked, three row fields and two Sums / Month in Columns / 270 dates, ms | 21.0 / 39.9 / 95.2 | 18.7 / 62.8 / 120.0 | 20.1 / 43.2 / 114.4 | 20.1 / 42.6 / 117.9 |
| PV-21, the answer laid out, the cube / 270 dates' cube, ms | 2.3 / 90.7 | 1.9 / 102.3 | 3.0 / 147.5 | 2.0 / 98.3 |
| PV-21, 1,000 changes folded, exact Sums / a double's Sum / Max, ms | 5.8 / 13.9 / 12.4 | 8.2 / 15.1 / 12.4 | 7.4 / 12.7 / 11.8 | 6.6 / 13.8 / 12.3 |
| PV-21, the Snapshot built from typed declarations, ms | 138.3 | 145.0 | 173.1 | 145.6 |
| SH-19, a full recalculation / a row inserted near the top / that insertion undone, ms | 901.5 / 1,769.1 / 2,176.8 | 1,165.2 / 2,085.5 / 2,498.4 | 1,259.6 / 2,030.0 / 2,639.4 | 1,085.8 / 2,067.5 / 2,563.4 |
| SH-19, an edit to A1 / A10000 / O5000, ms | 74.8 / 34.9 / 31.2 | 107.5 / 56.6 / 22.2 | 125.4 / 68.2 / 41.0 | 100.3 / 55.9 / 40.4 |

Against 0.3.0's record, X's first run moved more than 20% in fourteen of these, every one up: the records
built from objects (307 and 306 ms against 255 and 245), the Arrow file's write and its read from memory (170
and 268 against 116 and 209), the 270 dates asked (114.4 against 95.2), both cubes (3.0 and 147.5 against 2.3
and 90.7), the fold of exact Sums (7.4 against 5.8), the Snapshot from typed declarations (173.1 against
138.3), the full recalculation and the undo (1,259.6 and 2,639.4 against 901.5 and 2,176.8) and the three
edits (125.4, 68.2 and 41.0 against 74.8, 34.9 and 31.2). Set beside 0.3.0's code in this container, each is
the container's or the first run's spread: X's second run is within 10% of 0.3.0's code, or quicker than it, for
all of them but two, the Arrow file's read from memory and the edit to O5000, both below. The 270 dates' cube
read 147.5 ms in the first run and 98.3 in the second, against 102.3. One reading is the other way: Month in
Columns reads 43.2 and 42.6 ms at X against 62.8 for 0.3.0's code here, the quickest of whose seven runs took
37.1; that one median stood apart, and 0.3.0's record has it at 39.9.

**SH-19's edit to O5000** reads 41.0 and 40.4 ms at X against 22.2 for 0.3.0's code here and 31.2 in 0.3.0's
record, in every run of the whole class: 40.9 and 40.3 at X in two more
([`sh19-x-run3.log`](measure/ab/sh19-x-run3.log), [`sh19-x-run4.log`](measure/ab/sh19-x-run4.log)), 22.0 and
26.4 for 0.3.0's code ([`sh19-0.3.0-run2.log`](measure/ab/sh19-0.3.0-run2.log),
[`sh19-0.3.0-run3.log`](measure/ab/sh19-0.3.0-run3.log)). It is the order the class's three tests run in, and
not the engine: at X the full recalculation runs before the edits, and at 0.3.0's commit after them, as the
logs show. Run alone, the edits' test reads the same for both codes: 20.9 and 20.8 ms at X
([`sh19-edits-alone-x-1.log`](measure/ab/sh19-edits-alone-x-1.log),
[`sh19-edits-alone-x-3.log`](measure/ab/sh19-edits-alone-x-3.log)) and 23.5 and 20.6 for 0.3.0's code
([`sh19-edits-alone-0.3.0-2.log`](measure/ab/sh19-edits-alone-0.3.0-2.log),
[`sh19-edits-alone-0.3.0-4.log`](measure/ab/sh19-edits-alone-0.3.0-4.log)), the four runs taken in turn; two
earlier of each, whose logs a restart of the container took, read 20.6 and 20.6 against 20.8 and 21.6. One
cell recalculated and two Values changed in every run. What the recalculation before it leaves behind that
doubles a 20 ms edit (the heap it grew is the likely place) was not looked into; the measurement would be
steadier with each of its tests in a process of its own, and that is listed below.

**The Arrow file's reads** were the other place the two codes stood apart in the table: from memory 268 and
277 ms at X against 241 for 0.3.0's code, and from a stream 305 and 359 against 257. No file of
ExGrid.Data.Arrow changed; the Snapshot it builds is ExGrid.Data's, which did. The round trip was run alone,
the two codes in turn, three times each (`measure/ab/arrow-alone-0.3.0-1.log` to `-3.log`,
`arrow-alone-x-1.log` to `-3.log`): the write took 157, 162 and 150 ms for 0.3.0's code and 160, 155 and 142
for X, the read from memory 256, 261 and 264 against 239, 248 and 267, and the read from a stream 293, 274
and 311 against 319, 278 and 328. The runs of the two codes overlap in each, so the table's difference was
one run's spread: the stream's read ranges over some 40 to 50 ms on either code.

MEM-7 is `not run`, as Step 6 says: it measured the C# core's render, removed with that core (#501), and the
Script Core has no measurement of it yet.

**In the browser** (PV-21, DA-17, LV-15), on a published WebAssembly DemoHost without AOT, served by
`tests/browser/static-host.mjs`, with the demo API holding a million trades and the page's own export of a
million trades (89.7 MiB) as the CSV; **on a circuit** (SRV-6, SH-19's completion), on the Server host the suite
starts: [`measure/README.md`](measure/README.md). X's numbers are [`measure/metrics.json`](measure/metrics.json),
the first run's, with the runs' logs beside it; 0.3.0's are
[`../../2026-11-13-linux-signoff/measure/metrics.json`](../../2026-11-13-linux-signoff/measure/metrics.json). PV-21's
and DA-17's spec ran twice for 0.3.0's code in this container and twice more for X
(`measure/ab/0.3.0-metrics.json`, `0.3.0-run2-metrics.json`, `x-again-metrics.json`, `x-run3-metrics.json`).

**PV-21 and DA-17.** X's first run read slower than 0.3.0's record in everything that takes more than a few
frames, and its two later runs read as 0.3.0's code does here. Every gesture answers within 3 ms of 0.3.0's
record, each under PV-21's 0.1 s: opening a field's menu in 12.1 ms against 13.7, sorting A to Z in 15.6
against 14.0, a change of form in 15.6 to 17.8 against 13.7 to 15.0. The questions that need a new answer read
120.7 to 208.5 ms against 115.7 to 147.9, with first visual answers of 36 to 39 ms against 35 to 36. Below and
near the cap, the medians, in ms:

| Combinations | 0.3.0's record | 0.3.0's code, here | X | X again |
|---|---|---|---|---|
| 1,350 | 184.4 | 238.5, 181.3 | 364.6 | 187.0, 178.5 |
| 13,500 | 307.8 | 314.9, 291.7 | 420.9 | 414.3, 305.4 |
| 27,000 | 555.2 | 567.9, 650.6 | 799.0 | 562.8, 534.6 |
| 66,150 | 1,063.5 | 1,141.8, 1,183.0 | 1,388.8 | 1,176.1, 1,080.8 |
| 134,730 | 2,203.3 | 2,343.9, 2,047.7 | 2,639.5 | 2,190.2, 2,060.2 |
| 198,450 | 2,660.4 | 3,039.7, 2,909.0 | 3,086.6 | 2,834.0, 2,693.2 |
| 330,750, refused | 351.5 | 438.1, 389.1 | 530.9 | 411.1, 359.1 |

The longest task near the cap is 294 ms against 202 at 66,150 combinations, 356 against 368 at 134,730 and 698
against 631 at 198,450 in the first run, and 208 to 229, 348 to 363 and 601 to 602 in the two after it, where
0.3.0's code reads 210 to 213, 336 to 362 and 597 to 662: as it was, and still far over the 50 ms a task may
take, so what 0.2.0's record says of it stands, and it stays listed below. The readings of the first run that
moved more than 20% against 0.3.0's record, every one up but the last:

- two of the questions that need a new answer, ticking Book, 208.5 ms against 147.9, and the filter back to
  (All), 177.0 against 133.8; the later runs read 156.8 and 133.3, and 126.4 and 165.4, where 0.3.0's code reads
  142.8 and 185.3, and 145.5 and 124.5;
- the medians at 1,350, 13,500, 27,000 and 66,150 combinations and the refused question's, in the table, and
  beside them the first answers at 13,500 (475.4 ms against 349.6) and at 27,000 (1,077.3 against 636.2, inside
  a task of 147 against 97), and the longest task at 66,150;
- the longest task while the first question at load is answered, 130 ms against 108; the answer took 391
  against 341, and 0.3.0's code reads 334 and 403;
- 1,000 changes on /pivot-live, below;
- the Arrow file's longest task on its first read, 605 ms against 414, and its second read, 3,267 ms for the
  page against 2,701 and 2,828 in the browser against 2,312; the later runs read 453 and 428, 2,872 and 2,614,
  and 2,443 and 2,270, where 0.3.0's code reads 431 and 395, 2,704 and 2,652, and 2,327 and 2,302;
- the 89.7 MiB CSV, read in 4,532 ms against 3,463, with its first question answered in 343 against 263 and a
  longest task of 142 against 99 while it is read; the later runs read it in 3,624 and 3,418, where 0.3.0's code
  takes 3,678 and 3,579;
- and, down, the median first visual answer at 66,150 combinations, 38.7 ms against 78.6: it reads 38.6 and
  98.2 in the later runs and 106.5 and 91.8 for 0.3.0's code, one frame or three.

One of these does not settle as plainly as the rest. **13,500 combinations** read 420.9 and 414.3 ms in X's
first two runs and 305.4 in its third, where 0.3.0's code reads 314.9 and 291.7 and its record 307.8: the
third run is where 0.3.0's code is, and the reading stands at two levels a hundred milliseconds apart, as
0.2.1's record had it at 454.9. No other size does this, and the engine's own measurement of the answer does
not move (CoreCLR, above). It is listed below, to be read over more runs. The input delays, tenths of a
millisecond each, are not listed. DA-17's other readings: a million records from objects into a Snapshot in
2,440 ms against 2,653, the Arrow file's first read 10.3 s against 8.7 for the page and 3.1 s against 2.6 in
the browser, 8.7 and 8.3 s, and 2.7 and 2.7 s, in the later runs. All seven tests of `measure-pivot.spec.mjs`
passed as committed, the refused question's four runs among them, in each of the five runs.

**1,000 changes on /pivot-live** are applied in 123 ms against 0.3.0's 95, and reach the report's frame in 135
against 103, inside a task of 139 against 105 (+29%, +31%, +32%). The later runs read 96 and 82 ms applied, and
0.3.0's code here 93 and 82: the first run's again. The report is in the batch's frame in all 12 runs, as for
0.3.0. It stays inside PV-21's 0.2 s and over the 50 ms a task may take before the page reads as blocked, the
gap the user accepted on 2026-11-02 (ADR-0350 section 15).

**LV-15** ([`measure/lv15/run.log`](measure/lv15/run.log)): 1,000 changes to a million rows are applied in
46 ms against 0.3.0's 47, and reach the frame that shows the grid 102 ms after Apply began, against 86. The
task start to that frame reads 112 ms against 109, between 103 and 363 over the 12 runs. The longest task's
median is 59 ms with a maximum of 252, where 0.3.0's record has a median of 0 and a maximum of 156 (a run
with no long task reads 0, so the median turns on how many of the twelve hold one). The grid is painted in a frame
after the status line's in all 12 runs, where 0.3.0's record has it in the batch's own frame in 1 of 12. Run
once more for each code in this container (`measure/ab/0.3.0-live.log`, `x-again-live.log`): 0.3.0's code
applies in 41 ms and reaches the frame in 69, X in 47 and 76, each with a longest task of median 0 (maxima 187
and 191) and the grid a frame after the status line's in all 12 runs. The task start to the frame reads 217 ms
for 0.3.0's code there and 106 for X: the reading that stood at 190 in 0.2.1's record and at 110 and 109 in
0.2.0's and 0.3.0's stands at two levels in one container on one code, and neither is a move. Where the time
between the two frames goes is still not established; it stays listed below, with the LV rows' rewrite.

**SRV-6**: the hover band trails the pointer by 4 ms at no round trip and by 3 ms at 50 and at 150 ms, where
0.3.0's record has 2 ms at each (+100%, +50%, +50%), and no frame crosses the circuit while the pointer moves.
0.3.0's code reads 4, 3 and 3 ms in this container too (`measure/ab/0.3.0-server.log`), and X 4, 3 and 3 again:
the millisecond or two is the container's or Chrome 158's, and not the code's. The band is painted by the
Script Core in the browser, and the pointer does not cross the circuit (ADR-0350).

**SH-19** on a circuit: from the key to the frame with the completion list, =S takes 8.8 ms and =SU 7.5 at no
round trip, and 6.9 and 6.8 at 150 ms, against 5.7, 6.3, 5.9 and 7.0 in 0.3.0's record. One moved more than
20%: =S at no round trip, up 3.1 ms. Run once more for each code here (`measure/ab/0.3.0-sheet.log`,
`x-again-sheet.log`), 0.3.0's code reads 6.8, 5.3, 6.8 and 5.2 ms and X 7.6, 5.7, 6.9 and 7.1, each reading's
twelve runs overlapping the other code's: a millisecond or two either way, as in every record. The list is made
in the browser by the Script Core, so the round trip does not reach it.

**PV-48 and LV-23** are `not run`: their harnesses measured the update step by step and the heap over
redraws of the report Window path ADR-0370 section 3 ended, and nothing measures the Leaf Aggregate path that
replaced it yet; they go with the LV rows' rewrite, a Known limitation above.

**CI's layer-3 numbers** (BIG-6, BIG-7, PST-6, PF-6, PF-7, MEM-2, MEM-6, DOM-5): measured in every job of the
release run and written to its `metrics.json`, in the `layer3-records-*` artifacts. This container cannot reach
GitHub's artifact storage, so they are neither copied nor compared here; the tests that take them passed.
0.1.0's are in its record.

**PF-8**: `spikes/render-bench`'s core comparison (ADR-0350 section 15), Bench.React and a published
Bench.Client, five rounds each, each arm alone, with no console complaint: X's first run in
[`measure/pf8/`](measure/pf8/). [`measure/pf8/summary.txt`](measure/pf8/summary.txt) sets 0.3.0's record and
that run side by side, 0.3.0 first. It read slower than the record in 27 readings by more than 20% and half a
millisecond, 17 in the grid and 10 in the template, and quicker in none: the first run again. So both arms
were run once for 0.3.0's code in this container and once more for X
([`measure/ab/pf8-summary.txt`](measure/ab/pf8-summary.txt), 0.3.0's code first), and then the grid on Blazor
WebAssembly alone, the two codes in turn from one Chrome, three times each (`measure/ab/pf8-grid-0.3.0/`,
`measure/ab/pf8-grid-x/`), because two runs did not settle its pushes.

- **The grid on React.** X's second run is 0.3.0's code's, each reading within 20% or half a millisecond of
  it, but the 95th-percentile frame under ticks of 5 and of 25 of 100,000 rows: 48.5 and 47.5 ms against 37.4
  and 38.2, where 0.3.0's record has 50.2 and 37.8. That frame is two display frames or three, and each code
  has read both. The first run's eight moves (a push of every row of 100,000 in 30.4 ms against the record's
  23.6, a push to one of 1,000 in 2.7 against 1.9, 40 arrows in one task in 6.8 against 5.2) read 25.1, 2.2 and
  5.7 in the second, where 0.3.0's code here reads 23.7, 1.8 and 5.2.
- **The grid on Blazor WebAssembly.** The first run's nine moves were a push to one of 10,000 rows, 22.1 ms
  against the record's 14.2, and to one of 100,000, 99.6 against 81.4; a tick of one of 1,000, 11.2 against 7.4,
  and of 25, 14.2 against 11.4; three 95th-percentile frames under ticks; 40 arrows in one task, 8.2 against
  5.1; and the scroll's lag, 4.4 against 2.6. After two runs of each code its pushes of every row still stood
  apart, 43.2 and 39.0 ms of DOM work for 1,000 rows against 35.1, and 44.9 and 53.3 for 10,000 against 38.5,
  so they were read three times more for each: 42.7, 30.1 and 34.7 against 34.9, 33.8 and 30.1 for 1,000 rows,
  and 46.7, 42.9 and 38.3 against 38.4, 59.4 and 44.2 for 10,000. The two codes overlap there and in every
  other reading of the three pairs but one, a push to one of 1,000 rows, where X is the quicker (8.9, 8.6 and
  8.8 ms against 10.7, 12.2 and 9.1). No reading sets X's code above 0.3.0's.
- **Its push of every row of 1,000**, which 0.2.1's and 0.3.0's records listed for its frame, 46 ms where
  0.2.0's record read 32: the frame reads 46.6, 46.6 and 30.3 ms for 0.3.0's code in the three pairs and 46.5,
  30.4 and 46.9 for X, over DOM work of 30 to 43 ms. One code reads both in one container, so the step is the
  display frame's, as 0.3.0's record supposed: DOM work that ends past the second frame is shown in the third.
  It is no longer listed.
- **The template.** React is level in X's second run, each reading within 20% or half a millisecond of 0.3.0's
  code here, but a tick of 25 of 1,000, 3.7 ms against 2.7, which the first run read at 2.8. Blazor WebAssembly
  was run twice for X and once for 0.3.0's code, and X's two runs fall either side of it in most readings: a
  push of every row of 100,000 took 133.9 and 175.4 ms against 119.3, with 143.0 in 0.3.0's record; a push of
  every row of 1,000 reached its frame in 32.4 and 46.8 ms against 30.0, the frame's step again. With one run
  of 0.3.0's code these are not told apart from one run's spread, which the grid's three pairs put at a fifth
  to a half of a reading on this arm.
- **ExSheet and ExPivot.** Level with 0.3.0's record in the first run: ExSheet's edit of A1 with 20,000 cells
  recalculated took 176.3 ms against 167.6 at the median and 203.9 against 200.2 at the 95th percentile,
  ExPivot's amended trade 86.8 against 85.8 and its swapped columns 117.6 against 114.7. The second run and
  0.3.0's code here both read higher than either, and alike: the edit of A1 224.5 ms for X and 207.6 for
  0.3.0's code, the amended trade 91.9 and 96.8, the swapped columns 133.8 and 133.2. One reading of X's second
  run stands above both others: an edit of a cell nothing reads, 38.7 ms against 29.2 for 0.3.0's code and
  31.4 in X's first run, with the sheet's scroll lag at 11.7 ms against 6.4 and 6.5 in the same run.

