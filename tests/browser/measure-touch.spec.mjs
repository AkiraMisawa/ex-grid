import { test, expect, record, setRoundTrip, settled } from './fixtures.mjs';
import { SERVER } from './hosting.mjs';
import { phone } from './touch.mjs';

// RT-19 — what touch costs, beside what the mouse and the wheel cost on the same build and page. Observational, never a
// gate (Definition of Done §1, §34). Runs only when asked for, against the Server host, because the messages it counts
// are a circuit's:
//
//   EXGRID_HOSTING=server EXGRID_MEASURE=touch npx playwright test measure-touch.spec.mjs
//
// On /virtual, a fetched source of a hundred thousand rows, at 0 and 150 ms round trip, in Chrome's touch emulation:
// - a pan: a finger dragged up and down the Viewport for three seconds, beside the wheel scrolling the same distance a
//   step at a time: WebSocket frames each way per second, the gaps between animation frames (median and 95th
//   percentile), long tasks, and the rows in the DOM at the end;
// - a tap, beside a mouse click, on a cell: the frames the selection sends, and from the lift (or the release) to the
//   Focus painted on that cell.
// Chrome's emulation is not a phone: the real device's figures are the real-device record's (RT-18).

const MEASURE = process.env.EXGRID_MEASURE;
const ROUND_TRIPS = [0, 150];

test.skip(MEASURE !== 'touch', 'the measurements run only with EXGRID_MEASURE=touch');
test.skip(MEASURE === 'touch' && !SERVER, 'the measurements are of a circuit: run them with EXGRID_HOSTING=server');

const percentile = (values, p) => {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
};

// Frame gaps and long tasks in the page, from now until stopped.
const startWatching = (page) => page.evaluate(() => {
    const watch = { gaps: [], longTasks: 0, stopped: false };
    window.__touchWatch = watch;
    let last = performance.now();
    const tick = (at) => {
        watch.gaps.push(at - last);
        last = at;
        if (!watch.stopped) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    const observer = new PerformanceObserver((list) => { watch.longTasks += list.getEntries().length; });
    observer.observe({ entryTypes: ['longtask'] });
    watch.observer = observer;
});
const stopWatching = (page) => page.evaluate(() => {
    const watch = window.__touchWatch;
    watch.stopped = true;
    watch.observer.disconnect();
    delete window.__touchWatch;
    return { gaps: watch.gaps.slice(1), longTasks: watch.longTasks };
});

// WebSocket frames each way while `work` runs.
async function counted(context, page, work) {
    const client = await context.newCDPSession(page);
    await client.send('Network.enable');
    let sent = 0;
    let received = 0;
    client.on('Network.webSocketFrameSent', () => { sent += 1; });
    client.on('Network.webSocketFrameReceived', () => { received += 1; });
    const started = Date.now();
    await work();
    const seconds = (Date.now() - started) / 1000;
    await client.detach();
    return { sent, received, seconds };
}

test('RT-19: a touch pan and a tap beside the wheel and a click, at 0 and 150 ms round trip, on /virtual @blazor', async ({ browser }, testInfo) => {
    test.setTimeout(300_000);
    const results = {};
    for (const rtt of ROUND_TRIPS) {
        for (const input of ['touch', 'mouse']) {
            await setRoundTrip(0);
            const { context, page, grid, touch, centre } = await phone(browser, { width: 800, height: 900 }, '/virtual');
            try {
                await setRoundTrip(rtt);
                const viewport = await grid.locator('.ex-viewport').boundingBox();
                const x = Math.round(viewport.x + (viewport.width / 2));
                const top = Math.round(viewport.y + 60);
                const bottom = Math.round(viewport.y + viewport.height - 60);
                // The pan: three seconds of strokes, each a finger dragged from the bottom to the top of the Viewport
                // (or the wheel turned by the same distance), so the rows move as far either way.
                await startWatching(page);
                const pan = await counted(context, page, async () => {
                    const started = Date.now();
                    while (Date.now() - started < 3_000) {
                        if (input === 'touch') {
                            await touch('touchStart', { x, y: bottom });
                            for (let step = 1; step <= 12; step += 1) {
                                await touch('touchMove', { x, y: Math.round(bottom - ((bottom - top) * step / 12)) });
                            }
                            await touch('touchEnd');
                        } else {
                            await page.mouse.move(x, top);
                            for (let step = 1; step <= 12; step += 1) await page.mouse.wheel(0, Math.round((bottom - top) / 12));
                        }
                    }
                });
                const watched = await stopWatching(page);
                // The counts are read once the grid has answered the last stroke.
                await settled(grid);
                const rows = await grid.locator('.ex-viewport .ex-row').count();
                // The tap or the click, on the cell in the middle of what shows, from the lift to its Focus painted.
                const shown = await grid.locator('.ex-viewport .ex-row:not(.ex-placeholder)').nth(5).getAttribute('aria-rowindex');
                const row = Number(shown) - 2;
                const at = await centre(row, 1);
                await page.evaluate(() => { window.__liftedAt = undefined; window.addEventListener('pointerup', () => { window.__liftedAt = performance.now(); }, { capture: true, once: true }); });
                let lag;
                const selection = await counted(context, page, async () => {
                    if (input === 'touch') {
                        await touch('touchStart', at);
                        await touch('touchEnd');
                    } else {
                        await page.mouse.click(at.x, at.y);
                    }
                    // spec-lint: early-read: the measurement itself (EXGRID_MEASURE only): a frame loop in the page times how long the Focus takes to stand
                    lag = await page.evaluate((target) => new Promise((resolve) => {
                        const tick = () => {
                            const focus = document.querySelector('.ex-grid [aria-activedescendant]')?.getAttribute('aria-activedescendant');
                            if (window.__liftedAt !== undefined && typeof focus === 'string' && focus.endsWith(target)) resolve(performance.now() - window.__liftedAt);
                            else requestAnimationFrame(tick);
                        };
                        tick();
                    }), `r${row}c1`);
                });
                await expect(grid.locator(`[id$='r${row}c1']`)).toBeAttached();
                results[`rtt${rtt}`] = {
                    ...results[`rtt${rtt}`],
                    [input]: {
                        pan: {
                            framesSentPerSecond: Math.round(pan.sent / pan.seconds),
                            framesReceivedPerSecond: Math.round(pan.received / pan.seconds),
                            frameGapMs: { median: Math.round(percentile(watched.gaps, 0.5)), p95: Math.round(percentile(watched.gaps, 0.95)) },
                            longTasks: watched.longTasks,
                            rowsInDom: rows,
                        },
                        selection: { framesSent: selection.sent, framesReceived: selection.received, focusLagMs: Math.round(lag) },
                    },
                };
            } finally {
                await context.close();
            }
        }
    }
    await setRoundTrip(0);
    record(testInfo.project.name, { 'RT-19': results });
    testInfo.annotations.push({ type: 'RT-19', description: JSON.stringify(results) });
    console.log(`RT-19 ${JSON.stringify(results)}`);
});
