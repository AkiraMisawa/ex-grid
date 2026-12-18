import { test, expect, ownContext, settled } from './fixtures.mjs';
import { BASE_URL } from './hosting.mjs';
import { expectActiveDescendant } from './keyboard.mjs';

// The touch path's base (ADR-0045 Q4/Q5, ADR-0700): a phone's touch, as Chrome's touch emulation makes it with
// Input.dispatchTouchEvent, on /editable-rows. What only a browser shows: that a tap's compatibility events still
// select, that the field the grid then focuses asks for no software keyboard, that a double tap's own compatibility
// events are stopped, and that a long press's menu copies and pastes through the real clipboard. What a real phone
// does with the keyboard, the paste callout and native panning is the real-device record's (RT-18), not this file's.

const KIND = 1;
const QUANTITY = 3;

async function phone(browser) {
    const context = await ownContext(browser, {
        // A window as wide as the page's grid, so every cell a test touches is on screen: how the actions are framed
        // on a screen narrower than the grid is the adaptive frames' (ADR-0045 Q11, ADR-0262), not this file's.
        baseURL: BASE_URL, viewport: { width: 800, height: 900 }, hasTouch: true,
    });
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const page = await context.newPage();
    const errors = [];
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('pageerror', (error) => errors.push(String(error)));
    await page.goto('/editable-rows');
    const grid = page.locator('.ex-grid').first();
    await expect(grid.locator('.ex-row').first()).toBeVisible();
    const cdp = await context.newCDPSession(page);
    const touch = (type, point) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: point === undefined ? [] : [point] });
    // The middle of a cell, read where it stands now: a tap is aimed where the user sees the cell.
    const centre = async (row, column) => {
        const cellBox = await grid.locator(`[id$='r${row}c${column}']`).boundingBox();
        return { x: Math.round(cellBox.x + (cellBox.width / 2)), y: Math.round(cellBox.y + (cellBox.height / 2)) };
    };
    const tap = async (row, column) => {
        const point = await centre(row, column);
        await touch('touchStart', point);
        await touch('touchEnd');
    };
    // A long press: the contact is held until the menu it raises stands, then lifted. Nothing waits a set time; the
    // grid's own long-press time is what the menu waits for.
    const longPress = async (row, column) => {
        const point = await centre(row, column);
        await touch('touchStart', point);
        await expect(grid.locator(':scope > .ex-popover[role=menu]')).toBeVisible();
        await touch('touchEnd');
    };
    return { context, page, grid, tap, longPress, centre, touch, errors };
}

test('RT-2 / ADR-0700 section 4: a tap selects its cell and the field it focuses asks for no software keyboard; a double tap edits @behaviour', async ({ browser }) => {
    const { context, page, grid, tap, errors } = await phone(browser);
    try {
        await tap(2, QUANTITY);
        await expectActiveDescendant(grid, /r2c3$/u);
        const field = grid.locator('input.ex-key-field');
        await expect(field).toBeFocused();
        await expect(field).toHaveAttribute('inputmode', 'none');
        await tap(3, QUANTITY);
        await tap(3, QUANTITY);
        const editor = grid.locator('.ex-editor');
        await expect(editor).toBeFocused();
        await expect(editor).not.toHaveAttribute('inputmode', 'none');
        await settled(grid);
        // One edit, at the double-tapped cell: the second lift's compatibility click did not move the Focus.
        await expectActiveDescendant(grid, /r3c3$/u);
        await expect(page.locator('#edit-status')).toHaveText('Edited: —');
        expect(errors).toEqual([]);
    } finally {
        await context.close();
    }
});

test('ADR-0700 section 5: a long press opens the Selection\'s actions, whose Copy and Paste go through the real clipboard @behaviour', async ({ browser }) => {
    const { context, page, grid, longPress, errors } = await phone(browser);
    try {
        await longPress(1, QUANTITY);
        const menu = grid.locator(':scope > .ex-popover[role=menu]');
        await expect(menu.getByRole('menuitem')).toHaveText(['Copy', 'Copy with headers', 'Paste']);
        await expectActiveDescendant(grid, /r1c3$/u);
        await menu.getByRole('menuitem', { name: 'Copy', exact: true }).tap();
        await expect(menu).toBeHidden();
        // The copy's plain text is the cell as shown, ended as a row of a copy is (ADR-0005).
        await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/^2500\s*$/u);
        await longPress(2, QUANTITY);
        await menu.getByRole('menuitem', { name: 'Paste', exact: true }).tap();
        await expect(page.locator('#paste-status')).toHaveText('Pasted: 3:Quantity');
        await expect(grid.locator(`[id$='r2c${QUANTITY}']`)).toHaveText('2500');
        // A long press on a line whose Kind takes no write still opens the actions: the menu writes nothing.
        await longPress(0, KIND);
        await expect(menu).toBeVisible();
        expect(errors).toEqual([]);
    } finally {
        await context.close();
    }
});
