// Opens a Starter's application in the installed Chrome and reads what only a browser shows of its wiring (ADR-0550):
// that the grid drew its rows, that its stylesheet arrived and is the one its script was built with, that a design
// system's Wrapper drew it on that design system's surface, that the page takes a press and a key, and that the
// browser said nothing while it did. The grid's own behaviour is layer 3's, on the hosts; this judges only what a
// Starter adds, which is how an application is put together around the grid.
//
//   node tools/starters/probe.mjs <url> [--surface <selector>] [--picture <file.png>]
//
// It prints each finding and exits 1 when there is one. Chrome is the one Playwright resolves by channel, as layer 3
// resolves it; it runs headless, since nothing here reads a scrollbar.
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

/**
 * Opens `url` and returns what is wrong with the application there, one sentence each; none when it stands.
 * `surface` is a selector for the design system's element the grid must be drawn inside, when a Wrapper draws it.
 * `picture` is a file to write the page to once it has been read.
 */
export async function probe(url, { surface, picture } = {}) {
    const findings = [];
    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    try {
        const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
        const page = await context.newPage();
        const said = [];
        page.on('console', message => {
            if (message.type() === 'error' || message.type() === 'warning') said.push(`${message.type()}: ${message.text()}`);
        });
        page.on('pageerror', error => said.push(`exception: ${error.message}`));
        page.on('requestfailed', request => said.push(`request failed: ${request.url()}`));
        page.on('response', response => {
            if (response.status() >= 400) said.push(`${response.status()}: ${response.url()}`);
        });

        await page.goto(url, { waitUntil: 'load' });
        // The grid's root, which holds the element carrying role="grid" (ADR-0610) and the Settled Mark.
        const grid = page.locator('.ex-grid:has(> .ex-scroller > .ex-spacer > [role="grid"])');
        // The grid says when it has settled (ADR-0220): everything below is read after that, never after a wait.
        if (!await arrives(grid.and(page.locator('[data-ex-settled]')).waitFor({ state: 'attached', timeout: 60_000 }))) {
            const count = await grid.count();
            findings.push(count === 1 ? 'the grid never said it had settled.' : `the page holds ${count} grids, where a Starter's page holds one.`);
            findings.push(...said.map(line => `the browser reported: ${line}`));
            return findings;
        }

        const cells = grid.locator('[role="gridcell"]');
        if (await cells.count() < 8) {
            findings.push(`the grid drew ${await cells.count()} cells, fewer than one row of its eight columns.`);
            return findings;
        }
        const headers = await grid.locator('[role="columnheader"]').allTextContents();
        if (!headers.some(text => text.includes('Trade date'))) {
            findings.push(`no column is headed 'Trade date': the headers read ${JSON.stringify(headers)}.`);
        }

        // The stylesheet: without it the root is a static box whose text can be selected, and the notice of another
        // version's stylesheet stays out of the way only by its inline display.
        const painted = await grid.evaluate(root => {
            const style = getComputedStyle(root);
            const notice = root.querySelector('[data-ex-notice="stylesheet"]');
            return {
                position: style.position,
                userSelect: style.userSelect,
                notice: notice === null ? 'absent' : getComputedStyle(notice).display,
            };
        });
        if (painted.position !== 'relative' || painted.userSelect !== 'none') {
            findings.push(`the grid's stylesheet did not arrive: its root is position ${painted.position}, user-select ${painted.userSelect}.`);
        }
        if (painted.notice !== 'none') {
            findings.push(painted.notice === 'absent'
                ? "the grid's root holds no stylesheet notice to read."
                : 'the grid shows its notice of another version\'s stylesheet.');
        }
        if (surface !== undefined && await page.locator(surface).filter({ has: grid }).count() === 0) {
            findings.push(`the grid is not drawn inside ${surface}, the design system's surface its Wrapper brings.`);
        }

        // A press, then a key: the page is interactive, and the script that hears them is the grid's own.
        const focusHolder = grid.locator('[aria-activedescendant]').or(grid.and(page.locator('[aria-activedescendant]'))).first();
        // A cell takes no pointer events (ADR-0004): the press lands on the grid, at the cell's place.
        await cells.first().click({ force: true });
        if (!await arrives(focusHolder.waitFor({ state: 'attached', timeout: 15_000 }))) {
            findings.push('a press on a cell gave the grid no Focus: nothing in it names an active cell.');
        } else {
            const pressed = await focusHolder.getAttribute('aria-activedescendant');
            await page.keyboard.press('ArrowDown');
            const moved = page.waitForFunction(before => {
                const holder = document.querySelector('.ex-grid[aria-activedescendant], .ex-grid [aria-activedescendant]');
                return holder !== null && holder.getAttribute('aria-activedescendant') !== before;
            }, pressed, { timeout: 15_000 });
            if (!await arrives(moved)) {
                findings.push('ArrowDown did not move the Focus from the cell that was pressed.');
            }
        }

        if (said.length > 0) {
            findings.push(`the browser reported: ${said.join(' | ')}`);
        }
        if (picture !== undefined) {
            await page.screenshot({ path: picture });
        }
        return findings;
    } finally {
        await browser.close();
    }
}

/** Whether a wait of Playwright's was met: one that times out throws, and the probe words that as a finding. */
async function arrives(wait) {
    try {
        await wait;
        return true;
    } catch { // oxlint-disable-line ex-grid/no-catch -- Playwright: a wait that is not met throws, and each caller says what was missing
        return false;
    }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const { values, positionals } = parseArgs({
        allowPositionals: true,
        options: { surface: { type: 'string' }, picture: { type: 'string' } },
    });
    if (positionals.length !== 1) {
        console.error('Usage: node tools/starters/probe.mjs <url> [--surface <selector>] [--picture <file.png>]');
        process.exit(2);
    }
    const findings = await probe(positionals[0], values);
    for (const finding of findings) {
        console.error(`starter probe: ${positionals[0]}: ${finding}`);
    }
    process.exit(findings.length === 0 ? 0 : 1);
}
