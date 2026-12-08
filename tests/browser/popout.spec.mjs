import { test, expect } from './fixtures.mjs';

// VZ-16, issue #565 (ADR-0090's note of 2026-11-12): a grid drawn in a window the page opened, by the page's own
// script, is told that window's Device Pixel. Until the note the report read the script's own window, so such a
// grid drew its lines on the opener's Device Pixel and never heard its own window's change. Only a browser has
// two windows whose scales differ, and delivers one window's media query to a listener of the other's script;
// layer 2 holds the same rule over a window it fakes (browser-reports.test.ts).
//
// The second window's scale is CDP's override, as a display of another scale gives it. Under the override a
// change of scale alone evaluates no media query (VZ-16's own note, definition-of-done.md), so the width changes
// with it, as a window's does when it is dragged to a display of another scale.

/** What the grid's root says one Device Pixel is, in CSS pixels: the inline token the lines read (ADR-0090). */
function devicePixelOf(grid) {
    return grid.evaluate((root) => /--ex-dp:\s*([^;]+)/.exec(root.getAttribute('style') ?? '')?.[1]);
}

test('VZ-16 / #565: a grid in a window the page opened is told that window\'s Device Pixel, at its mount and as it changes (ADR-0090) @behaviour', async ({ page, context }) => {
    await page.goto('/popout');
    const [popup] = await Promise.all([page.waitForEvent('popup'), page.locator('#open-window').click()]);
    const said = [];
    popup.on('console', (message) => said.push(message.text()));
    popup.on('pageerror', (error) => said.push(error.message));
    const session = await context.newCDPSession(popup);
    const display = (scale, width) => session.send('Emulation.setDeviceMetricsOverride', { width, height: 440, deviceScaleFactor: scale, mobile: false });

    // The window stands on a display of 200% before anything is mounted in it.
    await display(2, 760);
    await expect.poll(() => popup.evaluate(() => devicePixelRatio)).toBe(2);
    const opener = await page.evaluate(() => devicePixelRatio);
    expect([2, 1.25], 'the opener is at a scale the second window never takes').not.toContain(opener);

    // At its mount the grid reads the window its element is in: half a CSS pixel, not the opener's.
    await page.locator('#toggle-grid').click();
    const grid = popup.locator('.ex-grid');
    await expect(grid.locator('.ex-row').first()).toBeVisible();
    await expect.poll(() => devicePixelOf(grid), { message: 'the Device Pixel at the mount, on a display of 200%' }).toBe('0.5px');

    // Dragged to a display of 125%: the change is that window's to tell, and the grid hears it.
    await display(1.25, 800);
    await expect.poll(() => devicePixelOf(grid), { message: 'the Device Pixel after the window moved to a display of 125%' }).toBe('0.8px');
    expect(await page.evaluate(() => devicePixelRatio), 'the opener\'s scale never moved').toBe(opener);

    // The window closed takes its grid with it, and nothing complains.
    await popup.close();
    await expect(page.locator('#popout-status')).toHaveText('Window: closed. Grid: not mounted.');
    expect(said).toEqual([]);
});

// DOM-6, issue #577 (ADR-0090's note of 2026-12-08): a grid in a window the page opened takes a press, typing and an
// edit as it does on the page. Its elements and its events are that window's, instances of that window's interfaces
// and of none of the opener's, where the grid's script runs. Until the note the core asked the script's own
// (`instanceof HTMLInputElement`): the Cell Editor's own field was "no input" and the edit threw, taking the window
// with it under a Chrome that draws the field, and a press on a column's menu button, "no element", opened nothing
// and said nothing. Only a browser has two windows, each with interfaces of its own; layer 1 holds the question
// itself over another realm's classes (any-window.test.ts).
for (const [chrome, field] of [['built-in', 'input.ex-editor'], ['mantine', 'input.mantine-ex-editor']]) {
    test(`DOM-6 / #577: a grid in a window the page opened takes typing into a cell and a press on a column menu, under the ${chrome} Chrome (ADR-0090) @behaviour`, async ({ page }) => {
        await page.goto('/popout');
        const [popup] = await Promise.all([page.waitForEvent('popup'), page.locator('#open-window').click()]);
        // The grid's script is the opener's, so what it throws is said there; the second window says its own.
        const said = [];
        for (const [name, from] of [['the page', page], ['the second window', popup]]) {
            from.on('console', (message) => said.push(`${name}: ${message.text()}`));
            from.on('pageerror', (error) => said.push(`${name}: ${error.message}`));
        }
        if (chrome === 'mantine') await page.locator('#toggle-chrome').click();
        await expect(page.locator('#chrome-status')).toHaveText(`Chrome: ${chrome}.`);
        await page.locator('#toggle-grid').click();
        const grid = popup.locator('.ex-grid');
        await expect(grid.locator('.ex-row').first()).toBeVisible();

        // A press on a cell, and digits typed at once: the Cell Editor opens over the cell with every one of them.
        // The Focus is named by the element that holds the keyboard, the Keyboard Field of a grid that edits (A11Y-5).
        const notional = grid.locator("[id$='-r1c2']");
        const holder = grid.locator('.ex-key-field');
        await notional.click({ force: true });
        await expect(holder).toHaveAttribute('aria-activedescendant', /-r1c2$/);
        await popup.keyboard.type('525');
        await expect(grid.locator(field)).toHaveValue('525');
        await expect(grid.locator(field)).toBeFocused();

        // Enter commits to the page that opened the window, and the keyboard is the grid's again, a row down.
        await popup.keyboard.press('Enter');
        await expect(page.locator('#edit-status')).toHaveText('Edited: Notional = 525');
        await expect(notional).toHaveText('525');
        await expect(grid.locator(field)).toHaveCount(0);
        await expect(holder).toHaveAttribute('aria-activedescendant', /-r2c2$/);
        await expect(holder).toBeFocused();

        // A press on a column's menu button opens its menu, and a press on a command there is answered.
        const trader = grid.getByRole('columnheader', { name: 'Trader' });
        await trader.locator('.ex-menu-button').click();
        await expect(grid.locator('.ex-popover')).toHaveCount(1);
        await grid.getByRole('menuitem', { name: 'Sort ascending' }).click();
        await expect(trader).toHaveAttribute('aria-sort', 'ascending');
        await expect(grid.locator('.ex-popover')).toHaveCount(0);

        await popup.close();
        await expect(page.locator('#popout-status')).toHaveText('Window: closed. Grid: not mounted.');
        expect(said).toEqual([]);
    });
}
