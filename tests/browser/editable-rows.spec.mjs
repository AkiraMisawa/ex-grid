import { test, expect, settled } from './fixtures.mjs';
import { keyField } from './keyboard.mjs';

// Columns whose Editable asks the row (ADR-0520), driven with real keys and the real clipboard against
// /editable-rows: six records with four blank lines below them, where a blank line takes typing in Kind
// alone and a record everywhere but Kind. What layers 1 and 2 cannot see is here: a real key on a cell
// whose row answers no lands nowhere (the Keyboard Field is read-only there, ADR-0080), and on Blazor
// the rows' answers cross from .NET with the rows and follow a row an edit replaced.
//
// Every "nothing opened" is read after a later input's effect has been seen: the inputs are taken in
// order, so by then the earlier keys have been handled, and an editor they had opened would have been
// committed by the press that followed, and shown in the cell or as a discarded edit.

test.beforeEach(async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/editable-rows');
    await expect(page.locator('.ex-grid').first().locator('.ex-row').first()).toBeVisible();
});

const grid = (page) => page.locator('.ex-grid').first();
const cell = (page, row, column) => grid(page).locator(`[id$='r${row}c${column}']`);

// Cells are pointer-events: none by design (ADR-0004): the press is hit-tested through to the Viewport.
const clickCell = (page, row, column, modifiers = []) => cell(page, row, column).click({ force: true, modifiers });

const KIND = 1;
const QUANTITY = 3;

/** Types on a record's Kind, which takes none, then a kind into line 7, which makes it a record. */
async function typeOnARecordThenFillABlankLine(page) {
    await clickCell(page, 0, KIND);
    await page.keyboard.type('x');
    await page.keyboard.press('F2');
    await page.keyboard.type('y');
    await clickCell(page, 6, KIND);
    await page.keyboard.type('Sell');
    await page.keyboard.press('Enter');
    await expect(page.locator('#edit-status')).toHaveText('Edited: line 7 Kind=Sell');
    await expect(cell(page, 6, KIND)).toHaveText('Sell');
}

/** Line 7 is a record now: its Kind takes no typing, and its Quantity, which took none, takes it. */
async function typeOnTheNewRecord(page) {
    await clickCell(page, 6, KIND);
    await page.keyboard.type('z');
    await clickCell(page, 6, QUANTITY);
    await page.keyboard.type('250');
    await page.keyboard.press('Enter');
    await expect(page.locator('#edit-status')).toHaveText('Edited: line 7 Quantity=250');
    await expect(cell(page, 6, QUANTITY)).toHaveText('250');
}

/** Nothing typed on a cell whose row answers no was written, opened an editor, or was thrown away as an edit. */
async function expectNothingLandedOnAKind(page) {
    await settled(grid(page));
    await expect(cell(page, 0, KIND)).toHaveText('Buy');
    await expect(cell(page, 6, KIND)).toHaveText('Sell');
    await expect(grid(page).locator('input.ex-editor')).toHaveCount(0);
    await expect(page.locator('#edit-discarded-status')).toHaveText('Edit discarded: —');
}

test('ED-40, CP-34: a cell whose row answers no takes no real typing, and a paste that covers one is refused whole with the cell named (ADR-0520) @behaviour', async ({ page }) => {
    await typeOnARecordThenFillABlankLine(page);
    await typeOnTheNewRecord(page);
    await expectNothingLandedOnAKind(page);
    // The Focus stands a row below the edit, on a blank line's Quantity, which takes no write: the field
    // that holds the keyboard there is read-only, and held none of the keys typed on such cells.
    await expect(keyField(grid(page))).toHaveJSProperty('readOnly', true);
    await expect(keyField(grid(page))).toHaveValue('');

    // Lines 6 to 8: two records and a blank line. Nothing is written, and the grid names the cell.
    await page.evaluate(() => navigator.clipboard.writeText('7\n8\n9'));
    await clickCell(page, 5, QUANTITY);
    await clickCell(page, 7, QUANTITY, ['Shift']);
    await page.keyboard.press('ControlOrMeta+V');
    await expect(page.locator('#paste-refused-status')).toHaveText('Paste refused: TargetCellNotEditable');
    await expect(grid(page).locator('.ex-announce')).toHaveText('Nothing was changed: Quantity cannot be edited in row 8. Select only cells that can be edited.');

    // Lines 6 and 7 alone take a block of their shape, which also shows the refused paste wrote neither.
    await page.evaluate(() => navigator.clipboard.writeText('7\n8'));
    await clickCell(page, 5, QUANTITY);
    await clickCell(page, 6, QUANTITY, ['Shift']);
    await page.keyboard.press('ControlOrMeta+V');
    await expect(page.locator('#paste-status')).toHaveText('Pasted: 6:Quantity 7:Quantity');
    await expect(cell(page, 5, QUANTITY)).toHaveText('7');
    await expect(cell(page, 6, QUANTITY)).toHaveText('8');
    await expect(cell(page, 7, QUANTITY)).toHaveText('');
});

test('ED-42, CP-34: the rows\' answers cross from .NET with the rows and follow a row an edit replaced, and a refusal for a cell reaches .NET by its name (ADR-0520) @blazor', async ({ page }) => {
    await typeOnARecordThenFillABlankLine(page);
    // Typed at once behind the edit: the keys wait for the row .NET sends back, and are judged by its answers.
    await typeOnTheNewRecord(page);
    await expectNothingLandedOnAKind(page);

    await page.evaluate(() => navigator.clipboard.writeText('7\n8\n9'));
    await clickCell(page, 5, QUANTITY);
    await clickCell(page, 7, QUANTITY, ['Shift']);
    await page.keyboard.press('ControlOrMeta+V');
    await expect(page.locator('#paste-refused-status')).toHaveText('Paste refused: TargetCellNotEditable');
    await settled(grid(page));
    await expect(page.locator('#paste-status')).toHaveText('Pasted: —');
    await expect(cell(page, 5, QUANTITY)).toHaveText('400');
});

// The page answers a Replace All with GridSource.From's Replace, handed its columns. Nothing but the request
// tells .NET which columns ask the row: were its RowEditableColumns lost on the way, the four records' kinds
// would be written.
test('FD-19: a Replace All reaches .NET naming the columns that ask the row, and is refused whole for cells whose rows answer no, each named in the panel (ADR-0520) @blazor', async ({ page }) => {
    await clickCell(page, 0, KIND);
    await page.keyboard.press('ControlOrMeta+h');
    const panel = grid(page).locator('.ex-popover-find');
    await page.keyboard.type('Buy');
    await expect(panel.locator('input').first()).toHaveValue('Buy');
    const replacement = panel.locator('input.ex-find-replace-field');
    await replacement.click();
    await page.keyboard.type('Hold');
    await expect(replacement).toHaveValue('Hold');

    await panel.locator('button.ex-find-replace-all').click();
    await expect(panel.locator('.ex-find-outcome')).toHaveText('Nothing was replaced. '
        + [1, 3, 4, 6].map((row) => `Row ${row}, Kind: this cell cannot be edited.`).join(' '));
    await expect(page.locator('#replace-status')).toHaveText('Replaced: refused, 4 cells');
    for (const row of [0, 2, 3, 5]) await expect(cell(page, row, KIND)).toHaveText('Buy');
});
