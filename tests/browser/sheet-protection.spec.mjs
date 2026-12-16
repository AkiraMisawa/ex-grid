import { test, expect } from './fixtures.mjs';
import { sheet, cell, clickCell, editor, expectFocusAt } from './sheet-helpers.mjs';

// A Protected Sheet with real keys and a real pointer (ADR-0650), on /workbook?protect=1: Claim is protected with its
// quantities and unit costs, B2:C4, unlocked, and the page lets the user switch protection from a tab's menu. What
// the engine refuses is judged by the shared cases and layer 2; here, what only a browser shows: that a key typed at
// machine speed onto a Locked cell opens nothing and leaves the cell as it was, with the notice painted under the
// grid; that the tab paints its lock mark; and that the tab's menu, opened by a real right click, switches it.
//
// The page's Workbook: Claim (A1 Item, B1 Qty, C1 Unit cost, D1 Amount; B2 2, C2 1240, D2 =B2*C2; B3 6, C3 289.5;
// B4 9, C4 38.25; A5 Total, D5 =SUM(D2:D4)) and Summary.

test.use({ viewport: { width: 1280, height: 1000 } });

const notice = (page) => page.locator('#workbook .ex-sheet-notice');
const claimTab = (page) => page.locator('#workbook .ex-sheet-tab', { hasText: 'Claim' });

async function openProtected(page) {
    await page.goto('/workbook?protect=1');
    await expect(cell(sheet(page), 'D5')).toHaveText('4561.25');
    await expect(claimTab(page)).toHaveAttribute('data-ex-protected', 'true');
}

test('SH-78: on a Protected Sheet a key, F2 and a double click open nothing on a Locked cell and the notice names it, while an unlocked cell takes typing (ADR-0650 section 6) @behaviour', async ({ page }) => {
    await openProtected(page);
    const grid = sheet(page);

    await clickCell(grid, 'D2');
    await expectFocusAt(grid, 'D2');
    // Typed straight on, with no wait: each key is judged where the grid takes it, and none opens the editor.
    // The notice stays until the Selection moves, so the reading is taken before any key that moves it.
    await page.keyboard.type('77');
    await page.keyboard.press('F2');
    await page.keyboard.press('Backspace');
    await expect(notice(page)).toHaveText('Nothing was changed: D2 is locked, and Claim is protected.');
    await expect(editor(grid)).toHaveCount(0);
    await expect(cell(grid, 'D2')).toHaveText('2480');
    // The Keyboard Field is read-only over a Locked cell, so an IME has nothing to compose into (ADR-0080).
    await clickCell(grid, 'A1');
    await expect(grid.locator('input.ex-key-field')).toHaveAttribute('readonly', '');
    await clickCell(grid, 'A1', { double: true });
    await expect(notice(page)).toHaveText('Nothing was changed: A1 is locked, and Claim is protected.');
    await expect(editor(grid)).toHaveCount(0);

    // An unlocked cell edits as any cell does, and the Formula over it follows.
    await clickCell(grid, 'B2');
    await expect(grid.locator('input.ex-key-field')).not.toHaveAttribute('readonly', '');
    await page.keyboard.type('3');
    await page.keyboard.press('Enter');
    await expect(cell(grid, 'B2')).toHaveText('3');
    await expect(cell(grid, 'D2')).toHaveText('3720');
    await expect(cell(grid, 'D5')).toHaveText('5801.25');
});

test('SH-79: the tab of a Protected Sheet paints its lock mark, and Unprotect Sheet from its menu lets a Locked cell open (ADR-0650 sections 8 and 9) @behaviour', async ({ page }) => {
    await openProtected(page);
    const grid = sheet(page);

    // The mark is painted: a box of its own before the name, masked by the lock's shape.
    const mark = await claimTab(page).evaluate(tab => {
        const style = getComputedStyle(tab, '::before');
        return { width: parseFloat(style.width), mask: style.maskImage };
    });
    expect(mark.width).toBeGreaterThan(0);
    expect(mark.mask).toContain('svg');
    await expect(claimTab(page)).toHaveAccessibleName('Claim, protected');
    await expect(page.locator('#workbook .ex-sheet-tab', { hasText: 'Summary' })).not.toHaveAttribute('data-ex-protected', /.*/);

    await claimTab(page).click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Unprotect Sheet' }).click();
    await expect(claimTab(page)).not.toHaveAttribute('data-ex-protected', /.*/);
    await expect(claimTab(page)).toHaveAccessibleName('Claim');
    await expect(notice(page)).toHaveText("Sheet 'Claim' is no longer protected. Undo starts again from here.");

    await clickCell(grid, 'A1');
    await page.keyboard.type('Items');
    await page.keyboard.press('Enter');
    await expect(cell(grid, 'A1')).toHaveText('Items');

    // Protect Sheet from the same menu puts it back, and the cell typed into is Locked again.
    await claimTab(page).click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Protect Sheet', exact: true }).click();
    await expect(claimTab(page)).toHaveAttribute('data-ex-protected', 'true');
    await clickCell(grid, 'A1');
    await page.keyboard.type('x');
    await expect(notice(page)).toHaveText('Nothing was changed: A1 is locked, and Claim is protected.');
    await expect(cell(grid, 'A1')).toHaveText('Items');
});
