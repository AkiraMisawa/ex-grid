import { expect } from './fixtures.mjs';

// Where a grid's keyboard is (ADR-0080, ADR-0610). On a grid with an editable column, the keyboard with
// no edit open is held by the grid's Keyboard Field — an unseen text field of its own inside the root,
// so that an IME can start on a selected cell: the field is the grid's one tab stop, with the grid
// element at -1, and carries aria-activedescendant, and focus that lands on the root or the grid
// element, by a press or by script, is passed on to the field at once. A display-only grid has no
// field, and keeps all of that on its grid element: the zero-size element inside the scroller that is
// `role="grid"` (ADR-0610; the root itself until 2026-12-14).
//
// So an assertion that a grid holds DOM focus means "the keyboard is this grid's", and reads "its own
// Keyboard Field, or its grid element where it has none" (expectKeyboardOn). The root is never seen
// holding it: focus landing there is handed on in the same task.
// aria-activedescendant is read from the element that carries it (keyboardCarrier), and a grid's tab
// stop is taken where it stands (expectTabStopTaken). A grid's own field is found by its place,
// KEY_FIELD below, never by its class alone: a grid nested in a cell has a field of its own, which is
// that grid's (ADR-0018). Every read is made in the page, so it answers for the grid as it is at that
// moment.

/** Where a grid's own Keyboard Field stands, from its root: in its own Viewport's field layer. */
const KEY_FIELD = ':scope > .ex-scroller > .ex-spacer > .ex-viewport > .ex-key-field-layer > input.ex-key-field';

/** Where a grid's own grid element stands, from its root (ADR-0610): first in its scroll content. */
export const GRID_ELEMENT = ':scope > .ex-scroller > .ex-spacer > .ex-table';

/** This grid's own Keyboard Field (ADR-0080), on a grid that edits: a display-only grid has none. */
export function keyField(grid) {
    return grid.locator(KEY_FIELD);
}

/**
 * This grid's own grid element (ADR-0610): what assistive technology reads as the grid, carrying
 * `role="grid"`, the counts, and on a display-only grid the tab stop and aria-activedescendant.
 */
export function gridElement(grid) {
    return grid.locator(GRID_ELEMENT);
}

/**
 * Whether the keyboard is this grid's with no edit open at this moment — DOM focus on its own
 * Keyboard Field, or on its root where it has none: true, or where the keyboard is instead, for a
 * failure to name.
 */
export function keyboardIsOn(grid) {
    return grid.evaluate((root, [path, element]) => {
        const active = document.activeElement;
        const field = root.querySelector(path);
        const table = root.querySelector(element);
        if (active !== null && active === (field ?? table)) {
            return true;
        }
        if (active === root) {
            return 'the root, which hands focus on to the grid (ADR-0610)';
        }
        if (active === table) {
            return 'the grid element, though this grid has a Keyboard Field (ADR-0080)';
        }
        if (active === null || active === document.body) {
            return 'the page body';
        }
        const name = active.tagName.toLowerCase() + (active.id ? `#${active.id}` : '')
            + [...active.classList].map((c) => `.${c}`).join('');
        return root.contains(active) ? `${name}, inside this grid` : name;
    }, [KEY_FIELD, GRID_ELEMENT]);
}

/**
 * Asserts the keyboard is this grid's with no edit open: DOM focus is on its own Keyboard Field —
 * never a nested grid's — or, on a display-only grid, which has none, on its grid element (ADR-0080,
 * ADR-0610).
 */
export async function expectKeyboardOn(grid, message = 'the keyboard is this grid\'s: its own Keyboard Field holds DOM focus, or its grid element where it has none (ADR-0080, ADR-0610)') {
    await expect.poll(() => keyboardIsOn(grid), { message }).toBe(true);
}

/**
 * The element that carries the grid's aria-activedescendant (ADR-0033, ADR-0080): its own Keyboard
 * Field on a grid that edits, its grid element on a display-only grid (ADR-0610). Chosen once the grid
 * is no longer Prerendered, since until then it has no field (A11Y-20).
 */
export async function keyboardCarrier(grid) {
    await expect(grid).not.toHaveAttribute('aria-busy', /.*/);
    return await keyField(grid).count() > 0 ? keyField(grid) : gridElement(grid);
}

/**
 * The grid's aria-activedescendant at this moment, read from the element that carries it
 * (keyboardCarrier): for `expect.poll`, and for a value kept to compare with a later one.
 */
export function activeDescendant(grid) {
    return grid.evaluate((root, [path, element]) => (root.querySelector(path) ?? root.querySelector(element))?.getAttribute('aria-activedescendant') ?? null,
        [KEY_FIELD, GRID_ELEMENT]);
}

/** Asserts the grid's aria-activedescendant, on the element that carries it (keyboardCarrier). */
export async function expectActiveDescendant(grid, expected) {
    await expect(await keyboardCarrier(grid)).toHaveAttribute('aria-activedescendant', expected);
}

/**
 * Waits until a grid has taken its one tab stop, as it does once it is interactive and no longer
 * Prerendered (A11Y-20): `tabindex="0"` on its own Keyboard Field, with the grid element at -1, on a
 * grid that edits, and on its grid element on a display-only grid (A11Y-4, ADR-0080, ADR-0610).
 */
export async function expectTabStopTaken(grid) {
    await expect.poll(() => grid.evaluate((root, [path, element]) => {
        const field = root.querySelector(path);
        const table = root.querySelector(element);
        return field !== null
            ? `field ${field.getAttribute('tabindex')}, grid ${table?.getAttribute('tabindex')}`
            : `grid ${table?.getAttribute('tabindex')}`;
    }, [KEY_FIELD, GRID_ELEMENT]), { message: 'the grid has taken its one tab stop: its Keyboard Field\'s where it has one, its grid element\'s otherwise (A11Y-4, A11Y-20, ADR-0080, ADR-0610)' })
        .toMatch(/^(field 0, grid -1|grid 0)$/);
}
