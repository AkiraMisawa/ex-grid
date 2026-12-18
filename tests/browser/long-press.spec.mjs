import { test, expect, settled } from './fixtures.mjs';
import { expectActiveDescendant } from './keyboard.mjs';

// A long press by touch opens the Context Menu (ADR-0036, ADR-0045 Q5, RT-3, issue #658), on /features. What layer 2
// cannot show is the browser's own sequence for a finger: Chromium's pointer and touch events from a real touch, its
// own contextmenu for a long touch, and the compatibility mouse press and click it raises when the finger lifts. Here
// the finger is the DevTools protocol's, so the events are the browser's. The thresholds, a pan, a lift and a second
// finger cancelling are judged in grid-long-press.test.ts.

function grid(page) {
    return page.locator('.ex-grid').first();
}

/** The centre of a cell, in the page's CSS pixels. */
async function centreOf(page, row, column) {
    const box = await grid(page).locator(`[id$='r${String(row)}c${String(column)}']`).boundingBox();
    if (box === null) throw new Error(`r${String(row)}c${String(column)} is not painted.`);
    return { x: box.x + (box.width / 2), y: box.y + (box.height / 2) };
}

test('RT-3: a finger held on a cell opens the grid\'s menu once on it, and lifting it neither closes the menu nor selects again (ADR-0036, #658) @behaviour', async ({ page }) => {
    await page.goto('/features');
    await expect(grid(page).locator('.ex-row').first()).toBeVisible();
    await settled(grid(page));
    const finger = await page.context().newCDPSession(page);
    try {
        const at = await centreOf(page, 3, 2);
        await finger.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x, y: at.y, id: 1 }] });
        // The finger rests: the menu stands once the press is long, whoever said so first, the grid or the browser.
        const menus = grid(page).locator('[role=menu]');
        await expect(menus).toHaveCount(1);
        await expect(menus.locator('button[role=menuitem]')).toHaveText(['Copy', 'Copy with headers', 'open-trade']);
        await expectActiveDescendant(grid(page), /r3c2$/);
        await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await settled(grid(page));
        // The lift raised no press or click on the cell beneath the menu: it stands, one, over the cell pressed.
        await expect(menus).toHaveCount(1);
        await expect(menus.locator('button[role=menuitem]').first()).toBeFocused();
        await expectActiveDescendant(grid(page), /r3c2$/);
    } finally {
        await finger.detach();
    }
});
