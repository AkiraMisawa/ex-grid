// @vitest-environment happy-dom
// Layer 2: the Selection Handle (ADR-0045 Q6/Q9/Q15/Q17, ADR-0260, ADR-0700). Which handle a grid shows from what the
// browser reports of its pointers and from the input itself, where the Selection Handle stands, and its drag, which
// moves the Extent while the Focus stays and never writes a cell (RT-4, RT-5, RT-12).
import { afterEach, describe, expect, it } from 'vitest';
import { defined } from '../src/must';
import type { GridColumn } from '../src/dom/grid-column';
import type { GridSelection } from '../src/selection/selection';
import type { GridClearIntent } from '../src/clipboard/clear-intent';
import { mount, painted, q, styleOf, trades, unmountAll, type Told, type Trade } from './grid-harness';

const columns: readonly GridColumn<Trade>[] = [
    { name: 'Book', type: 'text', value: trade => trade.book, width: 120, editable: true },
    { name: 'Notional', type: 'number', value: trade => trade.notional, width: 100, editable: true },
    { name: 'Desk', type: 'text', value: trade => `Desk-${trade.book}`, width: 80, editable: true },
    // A fourth, so a block of the first three is not whole rows.
    { name: 'Trader', type: 'text', value: trade => `T-${trade.book}`, width: 80, editable: true },
];

// Rows of 24 px; Book is 120 px wide, Notional 100 and Desk 80, so Notional's right edge is at 220.
const rowY = (row: number): number => (row * 24) + 5;
const columnX = (column: number): number => (column * 110) + 15;

let time = 1000;

function dispatch(target: Element, type: string, x: number, y: number, init: PointerEventInit): PointerEvent {
    const event = new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, ...init });
    Object.defineProperty(event, 'offsetX', { value: x });
    Object.defineProperty(event, 'offsetY', { value: y });
    Object.defineProperty(event, 'timeStamp', { value: time });
    target.dispatchEvent(event);
    return event;
}
// A touch on the Viewport, in its offsets.
const touch = (root: HTMLElement, type: string, x: number, y: number): PointerEvent =>
    dispatch(q(root, '.ex-viewport'), type, x, y, { pointerType: 'touch', pointerId: 7, clientX: x, clientY: y });
// A touch on the Selection Handle, in its box's offsets, the client coordinates where the Viewport's offsets put it.
function touchHandle(root: HTMLElement, type: string, x: number, y: number): PointerEvent {
    const box = defined(handleBox(root), 'the Selection Handle');
    return dispatch(handle(root), type, x, y, { pointerType: 'touch', pointerId: 7, clientX: box.left + x, clientY: box.top + y });
}
// A press and a release by mouse events alone, as a tap's compatibility events make them; with `pointer`, an actual
// mouse press, whose pointerdown comes first.
function mouse(root: HTMLElement, type: 'mousedown' | 'mouseup', x: number, y: number, init: MouseEventInit = {}, pointer = false): void {
    if (pointer && type === 'mousedown') dispatch(q(root, '.ex-viewport'), 'pointerdown', x, y, { pointerType: 'mouse' });
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, buttons: type === 'mouseup' ? 0 : 1, ...init });
    Object.defineProperty(event, 'offsetX', { value: x });
    Object.defineProperty(event, 'offsetY', { value: y });
    q(root, '.ex-viewport').dispatchEvent(event);
}

const handle = (root: HTMLElement): HTMLElement => q(root, '.ex-viewport > .ex-selection > .ex-selection-handle');
const handles = (root: HTMLElement): (string | null)[] =>
    [...root.querySelectorAll('.ex-viewport > .ex-selection > .ex-selection-handle')].map(piece => styleOf(piece));
const fillHandles = (root: HTMLElement): number => root.querySelectorAll('.ex-viewport > .ex-selection > .ex-fill-handle').length;
function handleBox(root: HTMLElement): { readonly left: number; readonly top: number } | undefined {
    const style = styleOf(root.querySelector('.ex-viewport > .ex-selection > .ex-selection-handle'));
    const found = style === undefined || style === null ? null : /left: (-?[\d.]+)px; top: (-?[\d.]+)px/u.exec(style);
    return found === null ? undefined : { left: Number(found[1]), top: Number(found[2]) };
}

function heard(browser: Partial<Pick<Told, 'finely'>> = {}, fill = false): {
    readonly root: HTMLElement; readonly told: Told; readonly selection: () => GridSelection; readonly edits: unknown[];
} {
    let selection: GridSelection | undefined;
    const edits: unknown[] = [];
    const { root, told } = mount<Trade>({
        columns, rows: trades(100), rowHeight: 24, viewportHeight: 320, viewportWidth: 720, showFillHandle: fill,
        onSelectionChanged: next => { selection = next; }, onEdit: edit => { edits.push(edit); },
        ...(fill ? { onFill: () => undefined } : {}),
    }, browser);
    return { root, told, selection: () => defined(selection, 'the Selection heard'), edits };
}

// Selects rows 2 to 3 of Book and Notional with the mouse, the Focus on (2, 0).
async function selectBlock(root: HTMLElement): Promise<void> {
    mouse(root, 'mousedown', columnX(0), rowY(2));
    mouse(root, 'mouseup', columnX(0), rowY(2));
    mouse(root, 'mousedown', columnX(1), rowY(3), { shiftKey: true });
    mouse(root, 'mouseup', columnX(1), rowY(3), { shiftKey: true });
    await painted();
}

afterEach(unmountAll);

describe('the Selection Handle (ADR-0700)', () => {
    it('RT-4 / ADR-0260: a browser that reports a fine, hovering pointer starts with the fill handle; one that does not, or cannot say, with the Selection Handle', async () => {
        expect.hasAssertions();
        const mouseFirst = heard({ finely: true }, true);
        await painted();
        await selectBlock(mouseFirst.root);
        expect([handles(mouseFirst.root), fillHandles(mouseFirst.root)]).toEqual([[], 1]);
        unmountAll();
        for (const finely of [false, undefined]) {
            const touchFirst = heard({ finely }, true);
            await painted();
            await selectBlock(touchFirst.root);
            // Centred on the block's bottom-right corner, (220, 96): a 40 px box, its 14 px dot given to the stylesheet.
            expect([handles(touchFirst.root), fillHandles(touchFirst.root)])
                .toEqual([['left: 200px; top: 76px; width: 40px; height: 40px; --ex-selection-handle-dot: 14px'], 0]);
            unmountAll();
        }
    });

    it('RT-4 / ADR-0045 Q9: a touch switches to the Selection Handle, a mouse press switches back, and a first touch on the painted fill handle does only that', async () => {
        expect.hasAssertions();
        const { root, selection } = heard({ finely: true }, true);
        await painted();
        await selectBlock(root);
        // The first touch lands on the fill handle, at the block's corner: the presentation changes, nothing else does.
        touch(root, 'pointerdown', 220, 96);
        touch(root, 'pointerup', 220, 96);
        const end = new Event('touchend', { bubbles: true, cancelable: true });
        q(root, '.ex-viewport').dispatchEvent(end);
        await painted();
        expect([end.defaultPrevented, selection().ranges, fillHandles(root), handles(root).length])
            .toEqual([true, [{ topRow: 2, leftColumn: 0, rowCount: 2, columnCount: 2 }], 0, 1]);
        // A mouse press brings the fill handle back.
        mouse(root, 'mousedown', columnX(0), rowY(2), {}, true);
        mouse(root, 'mouseup', columnX(0), rowY(2));
        await painted();
        expect([fillHandles(root), handles(root).length]).toEqual([1, 0]);
    });

    it('RT-5: dragging it moves the Extent while the Focus stays, by the cell the handle\'s corner reaches, and writes nothing', async () => {
        expect.hasAssertions();
        const { root, selection, edits } = heard({ finely: false });
        await painted();
        await selectBlock(root);
        touchHandle(root, 'pointerdown', 20, 20);
        // Within the slop it moves nothing.
        touch(root, 'pointermove', 224, 100);
        await painted();
        expect(selection().ranges).toEqual([{ topRow: 2, leftColumn: 0, rowCount: 2, columnCount: 2 }]);
        // Two rows down and a column across: the corner passes half a row into row 5, and into Desk.
        touch(root, 'pointermove', 250, 96 + 36 + 1);
        await painted();
        expect([selection().ranges, selection().focus]).toEqual([[{ topRow: 2, leftColumn: 0, rowCount: 4, columnCount: 3 }], { row: 2, column: 0 }]);
        // Back across the Focus: the range turns, and the handle goes to its top, across from the Focus; one column
        // wide, it stands on that column's right.
        touch(root, 'pointermove', 75, 30);
        await painted();
        expect([selection().ranges, selection().focus]).toEqual([[{ topRow: 0, leftColumn: 0, rowCount: 3, columnCount: 1 }], { row: 2, column: 0 }]);
        touch(root, 'pointerup', 75, 30);
        await painted();
        expect(handleBox(root)).toEqual({ left: 100, top: -20 });
        expect(edits).toEqual([]);
    });

    it('RT-5: a range of whole columns stays whole columns as its handle moves', async () => {
        expect.hasAssertions();
        const { root, selection } = heard({ finely: false });
        await painted();
        mouse(root, 'mousedown', columnX(0), rowY(4));
        mouse(root, 'mouseup', columnX(0), rowY(4));
        root.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', ctrlKey: true, bubbles: true, cancelable: true }));
        await painted();
        expect(handles(root).length).toBe(1);
        touchHandle(root, 'pointerdown', 20, 20);
        touch(root, 'pointermove', 250, 200);
        await painted();
        expect(selection().ranges).toEqual([{ topRow: 0, leftColumn: 0, rowCount: 100, columnCount: 3 }]);
    });

    it('RT-12: a drag the browser takes back keeps the last Selection it reached, and the next move moves nothing', async () => {
        expect.hasAssertions();
        const { root, selection } = heard({ finely: false });
        await painted();
        await selectBlock(root);
        touchHandle(root, 'pointerdown', 20, 20);
        touch(root, 'pointermove', 200, 96 + 36 + 1);
        touch(root, 'pointercancel', 200, 96 + 36 + 1);
        touch(root, 'pointermove', 250, 300);
        await painted();
        expect(selection().ranges).toEqual([{ topRow: 2, leftColumn: 0, rowCount: 4, columnCount: 2 }]);
    });

    it('ADR-0045 Q17: a disjoint Selection, or an open edit, shows no Selection Handle', async () => {
        expect.hasAssertions();
        const { root } = heard({ finely: false });
        await painted();
        await selectBlock(root);
        mouse(root, 'mousedown', columnX(0), rowY(8), { ctrlKey: true });
        mouse(root, 'mouseup', columnX(0), rowY(8), { ctrlKey: true });
        await painted();
        expect(handles(root)).toEqual([]);
    });

    it('a finger lifted from the handle without moving selects the cell beneath it only outside the Selection', async () => {
        expect.hasAssertions();
        const { root, selection } = heard({ finely: false });
        await painted();
        await selectBlock(root);
        // The box's top-left quarter lies over the block: the Selection stands.
        touchHandle(root, 'pointerdown', 10, 10);
        touchHandle(root, 'pointerup', 10, 10);
        await painted();
        expect(selection().ranges).toEqual([{ topRow: 2, leftColumn: 0, rowCount: 2, columnCount: 2 }]);
        // Its bottom-right quarter over (4, 2): that cell is selected.
        time += 1000;
        touchHandle(root, 'pointerdown', 30, 30);
        touchHandle(root, 'pointerup', 30, 30);
        await painted();
        expect(selection().ranges).toEqual([{ topRow: 4, leftColumn: 2, rowCount: 1, columnCount: 1 }]);
    });
});

// The Selection's actions button (ADR-0700 section 14), its style, and a touch on it in its box's offsets.
const actions = (root: HTMLElement): (string | null)[] =>
    [...root.querySelectorAll('.ex-viewport > .ex-selection > .ex-selection-actions')].map(piece => styleOf(piece));
function touchActions(root: HTMLElement, type: string, x: number, y: number): PointerEvent {
    return dispatch(q(root, '.ex-viewport > .ex-selection > .ex-selection-actions'), type, x, y, { pointerType: 'touch', pointerId: 9, clientX: x, clientY: y });
}
const menuLabels = (root: HTMLElement): (string | null)[] =>
    [...root.querySelectorAll(':scope > .ex-popover[role=menu] button[role=menuitem]')].map(item => item.textContent);
function menuItem(root: HTMLElement, name: string): HTMLButtonElement {
    return defined([...root.querySelectorAll<HTMLButtonElement>(':scope > .ex-popover[role=menu] button[role=menuitem]')]
        .find(item => item.textContent === name), name);
}

function cleared(): { readonly root: HTMLElement; readonly selection: () => GridSelection; readonly clears: GridClearIntent[] } {
    let selection: GridSelection | undefined;
    const clears: GridClearIntent[] = [];
    const { root } = mount<Trade>({
        columns, rows: trades(100), rowHeight: 24, viewportHeight: 320, viewportWidth: 720,
        onSelectionChanged: next => { selection = next; }, onEdit: () => undefined, onClear: intent => { clears.push(intent); },
    }, { finely: false });
    return { root, selection: () => defined(selection, 'the Selection heard'), clears };
}

describe('the Selection\'s actions button (ADR-0700 section 14)', () => {
    it('RT-3 / ADR-0045 Q5: it stands off the range at the Focus\'s corner, across from the handle, and only while touch is the input', async () => {
        expect.hasAssertions();
        const { root } = cleared();
        await painted();
        await selectBlock(root);
        // The Focus is (2, 0), the handle at (220, 96): the button stands above the block, beside its left edge, held at
        // the grid's left.
        expect([actions(root), handles(root).length]).toEqual([['left: 0px; top: 8px; width: 40px; height: 40px'], 1]);
        // The Focus moved to the block's bottom-right corner puts the handle at the top-left and the button below the
        // block, beside its right edge.
        mouse(root, 'mousedown', columnX(1), rowY(3));
        mouse(root, 'mouseup', columnX(1), rowY(3));
        mouse(root, 'mousedown', columnX(0), rowY(2), { shiftKey: true });
        mouse(root, 'mouseup', columnX(0), rowY(2), { shiftKey: true });
        await painted();
        expect(actions(root)).toEqual(['left: 220px; top: 96px; width: 40px; height: 40px']);
        // A mouse press takes the touch presentation away, and the button with it.
        mouse(root, 'mousedown', columnX(0), rowY(2), {}, true);
        mouse(root, 'mouseup', columnX(0), rowY(2));
        await painted();
        expect(actions(root)).toEqual([]);
    });

    it('RT-3 / ADR-0045 Q5: a tap on it opens the menu over the Selection as it stands, with Edit and Clear contents; Clear clears the whole range', async () => {
        expect.hasAssertions();
        const { root, selection, clears } = cleared();
        await painted();
        await selectBlock(root);
        touchActions(root, 'pointerdown', 20, 20);
        touchActions(root, 'pointerup', 21, 20);
        const end = new Event('touchend', { bubbles: true, cancelable: true });
        q(root, '.ex-viewport').dispatchEvent(end);
        await painted();
        expect([end.defaultPrevented, selection().ranges, menuLabels(root)])
            .toEqual([true, [{ topRow: 2, leftColumn: 0, rowCount: 2, columnCount: 2 }], ['Copy', 'Copy with headers', 'Edit', 'Clear contents']]);
        menuItem(root, 'Clear contents').click();
        expect(clears.map(intent => intent.targets)).toEqual([[{ topRow: 2, leftColumn: 0, rowCount: 2, columnCount: 2 }]]);
    });

    it('RT-3 / ADR-0045 Q4: the menu\'s Edit opens the editing dialog on the Focus, and the button goes while it stands', async () => {
        expect.hasAssertions();
        const { root, selection } = cleared();
        await painted();
        await selectBlock(root);
        touchActions(root, 'pointerdown', 20, 20);
        touchActions(root, 'pointerup', 20, 20);
        menuItem(root, 'Edit').click();
        await painted();
        expect([root.querySelector(':scope > .ex-edit-dialog') !== null, selection().focus, actions(root)]).toEqual([true, { row: 2, column: 0 }, []]);
    });

    it('RT-12: a finger that moved off the button before it lifted, or that the browser took back for a pan, opens nothing', async () => {
        expect.hasAssertions();
        const { root } = cleared();
        await painted();
        await selectBlock(root);
        touchActions(root, 'pointerdown', 20, 20);
        touchActions(root, 'pointerup', 60, 20);
        await painted();
        expect(menuLabels(root)).toEqual([]);
        time += 1000;
        touchActions(root, 'pointerdown', 20, 20);
        touchActions(root, 'pointercancel', 20, 20);
        touchActions(root, 'pointerup', 20, 20);
        await painted();
        expect(menuLabels(root)).toEqual([]);
    });
});
