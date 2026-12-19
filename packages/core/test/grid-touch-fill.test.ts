// @vitest-environment happy-dom
// Layer 2: Fill by touch (ADR-0045 Q10/Q20/Q27, ADR-0700 section 11). While touch is the input a grid that fills offers
// Fill in its Context Menu; the Selection's handle then chooses the cells, a preview shows them, and nothing is written
// until Apply, which raises the one Fill Intent the mouse's drag would raise. Cancel, Escape, a contact elsewhere and an
// interrupted drag write nothing; an order moved before Apply is refused, never rebound (RT-6, RT-12).
import { afterEach, describe, expect, it } from 'vitest';
import { defined } from '../src/must';
import type { GridColumn } from '../src/dom/grid-column';
import { GridSource } from '../src/source/grid-source';
import type { GridFillIntent } from '../src/selection/fill-intent';
import type { GridRefusal } from '../src/dom/grid-refusal';
import { mount, painted, q, styleOf, trades, unmountAll, type Trade } from './grid-harness';

const columns: readonly GridColumn<Trade>[] = [
    { name: 'Book', type: 'text', value: trade => trade.book, width: 120, editable: true },
    { name: 'Notional', type: 'number', value: trade => trade.notional, width: 100, editable: true },
    { name: 'Desk', type: 'text', value: trade => `Desk-${trade.book}`, width: 80, editable: true },
    { name: 'Trader', type: 'text', value: trade => `T-${trade.book}`, width: 80, editable: true },
];

const rowY = (row: number): number => (row * 24) + 5;
const columnX = (column: number): number => (column * 110) + 15;

// Each contact a second after the last, so no two taps make a double tap.
let time = 1000;

function dispatch(target: Element, type: string, x: number, y: number, init: PointerEventInit): void {
    const event = new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, ...init });
    if (type === 'pointerdown') time += 1000;
    Object.defineProperty(event, 'offsetX', { value: x });
    Object.defineProperty(event, 'offsetY', { value: y });
    Object.defineProperty(event, 'timeStamp', { value: time });
    target.dispatchEvent(event);
}
const touch = (root: HTMLElement, type: string, x: number, y: number): void => {
    dispatch(q(root, '.ex-viewport'), type, x, y, { pointerType: 'touch', pointerId: 7, clientX: x, clientY: y });
};
const handle = (root: HTMLElement): HTMLElement => q(root, '.ex-viewport > .ex-selection > .ex-selection-handle');
function handleBox(root: HTMLElement): { readonly left: number; readonly top: number } {
    const found = /left: (-?[\d.]+)px; top: (-?[\d.]+)px/u.exec(String(styleOf(handle(root))));
    if (found === null) throw new Error('The handle has no place.');
    return { left: Number(found[1]), top: Number(found[2]) };
}
const touchHandle = (root: HTMLElement, type: string, x: number, y: number): void => {
    const box = handleBox(root);
    dispatch(handle(root), type, x, y, { pointerType: 'touch', pointerId: 7, clientX: box.left + x, clientY: box.top + y });
};
function mouse(root: HTMLElement, type: 'mousedown' | 'mouseup', x: number, y: number, init: MouseEventInit = {}): void {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, buttons: type === 'mouseup' ? 0 : 1, ...init });
    Object.defineProperty(event, 'offsetX', { value: x });
    Object.defineProperty(event, 'offsetY', { value: y });
    q(root, '.ex-viewport').dispatchEvent(event);
}
// The menu as a long press's contextmenu reaches the grid: after a touch that the grid left to the browser.
function openMenu(root: HTMLElement, byTouch = true): void {
    if (byTouch) {
        touch(root, 'pointerdown', columnX(0), rowY(2));
        touch(root, 'pointerup', columnX(0), rowY(2));
    }
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 50, clientY: 60 });
    Object.defineProperty(event, 'offsetX', { value: columnX(0) });
    Object.defineProperty(event, 'offsetY', { value: rowY(2) });
    q(root, '.ex-viewport').dispatchEvent(event);
}
const menuItems = (root: HTMLElement): string[] => [...root.querySelectorAll<HTMLButtonElement>('.ex-popover button[role=menuitem]')]
    .map(found => (found.disabled ? `${found.textContent} (disabled)` : found.textContent));
function runFill(root: HTMLElement): void {
    openMenu(root);
    const item = defined([...root.querySelectorAll<HTMLButtonElement>('.ex-popover button[role=menuitem]')].find(found => found.textContent === 'Fill'), `Fill among ${JSON.stringify(menuItems(root))}`);
    item.click();
}
const bar = (root: HTMLElement): HTMLElement | null => root.querySelector(':scope > .ex-fill-bar');
const barButton = (root: HTMLElement, label: string): HTMLButtonElement =>
    defined([...q(root, ':scope > .ex-fill-bar').querySelectorAll('button')].find(found => found.textContent === label), label);
const target = (root: HTMLElement): (string | null)[] => [...root.querySelectorAll('.ex-fill-target')].map(piece => styleOf(piece));

function filled(options: { readonly source?: GridSource<Trade> } = {}): {
    readonly root: HTMLElement; readonly intents: GridFillIntent[]; readonly refusals: GridRefusal[];
} {
    const intents: GridFillIntent[] = [];
    const refusals: GridRefusal[] = [];
    const { root } = mount<Trade>({
        columns, ...(options.source === undefined ? { rows: trades(100) } : { source: options.source }), rowHeight: 24, viewportHeight: 320,
        viewportWidth: 720, showFillHandle: true, onFill: intent => { intents.push(intent); }, onRefused: refusal => { refusals.push(refusal); },
    }, { finely: false });
    return { root, intents, refusals };
}

// Rows 2 to 3 of Book and Notional, the Focus on (2, 0): the handle's box at (200, 76), on the corner (220, 96).
async function selectBlock(root: HTMLElement): Promise<void> {
    mouse(root, 'mousedown', columnX(0), rowY(2));
    mouse(root, 'mouseup', columnX(0), rowY(2));
    mouse(root, 'mousedown', columnX(1), rowY(3), { shiftKey: true });
    mouse(root, 'mouseup', columnX(1), rowY(3), { shiftKey: true });
    await painted();
}

// The handle dragged two rows down from the block and lifted.
async function dragDown(root: HTMLElement): Promise<void> {
    touchHandle(root, 'pointerdown', 20, 20);
    touch(root, 'pointermove', 200, 96 + 36 + 1);
    touch(root, 'pointerup', 200, 96 + 36 + 1);
    await painted();
}

afterEach(unmountAll);

describe('Fill by touch (ADR-0700 section 11)', () => {
    it('ADR-0045 Q10: the Context Menu offers Fill while touch is the input; it stands a bar with Cancel and Apply, Apply off until the handle reaches past the source', async () => {
        expect.hasAssertions();
        const { root } = filled();
        await painted();
        await selectBlock(root);
        openMenu(root);
        expect(menuItems(root)).toContain('Fill');
        runFill(root);
        await painted();
        const shown = q(root, ':scope > .ex-fill-bar');
        expect([shown.getAttribute('role'), shown.querySelector('.ex-edit-dialog-title')?.textContent, [...shown.querySelectorAll('button')].map(found => found.textContent)])
            .toEqual(['group', 'Drag the handle over the cells to fill', ['Cancel', 'Apply']]);
        expect([barButton(root, 'Apply').disabled, handleBox(root)]).toEqual([true, { left: 200, top: 76 }]);
    });

    it('RT-6: the drag previews the target and the lift writes nothing; Apply raises the one Fill Intent the mouse\'s drag would, and the bar goes', async () => {
        expect.hasAssertions();
        const { root, intents } = filled();
        await painted();
        await selectBlock(root);
        runFill(root);
        await painted();
        await dragDown(root);
        // The preview: the source and rows 4 to 5 below it, as the mouse's drag outlines them; the handle on its corner.
        expect([target(root), handleBox(root), intents, barButton(root, 'Apply').disabled])
            .toEqual([['left: 0px; top: 48px; width: 220px; height: 96px'], { left: 200, top: 124 }, [], false]);
        barButton(root, 'Apply').click();
        await painted();
        expect(intents.map(({ source, target: written, direction }) => ({ source, target: written, direction }))).toEqual([{
            source: { topRow: 2, leftColumn: 0, rowCount: 2, columnCount: 2 },
            target: { topRow: 4, leftColumn: 0, rowCount: 2, columnCount: 2 },
            direction: 'down',
        }]);
        expect([bar(root), target(root)]).toEqual([null, []]);
    });

    it('ADR-0700 section 11: a finger lifted on Apply presses it then, once, the click that may follow doing nothing', async () => {
        expect.hasAssertions();
        const { root, intents } = filled();
        await painted();
        await selectBlock(root);
        runFill(root);
        await painted();
        await dragDown(root);
        const apply = barButton(root, 'Apply');
        dispatch(apply, 'pointerdown', 5, 5, { pointerType: 'touch', pointerId: 9 });
        dispatch(apply, 'pointerup', 5, 5, { pointerType: 'touch', pointerId: 9 });
        apply.click();
        await painted();
        expect([intents.length, bar(root)]).toEqual([1, null]);
    });

    it('RT-12 / ADR-0045 Q27: Cancel, Escape, a tap elsewhere and an interrupted drag each end the Fill and write nothing', async () => {
        expect.hasAssertions();
        const { root, intents } = filled();
        await painted();
        await selectBlock(root);
        const begin = async (): Promise<void> => {
            runFill(root);
            await painted();
            await dragDown(root);
            expect(target(root)).toHaveLength(1);
        };
        await begin();
        barButton(root, 'Cancel').click();
        await painted();
        expect([bar(root), target(root)]).toEqual([null, []]);
        await begin();
        root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        await painted();
        expect([bar(root), target(root)]).toEqual([null, []]);
        await begin();
        touch(root, 'pointerdown', columnX(3), rowY(9));
        touch(root, 'pointerup', columnX(3), rowY(9));
        await painted();
        expect([bar(root), target(root)]).toEqual([null, []]);
        await selectBlock(root);
        runFill(root);
        await painted();
        touchHandle(root, 'pointerdown', 20, 20);
        touch(root, 'pointermove', 200, 96 + 36 + 1);
        touch(root, 'pointercancel', 200, 96 + 36 + 1);
        await painted();
        expect([bar(root), target(root), intents]).toEqual([null, [], []]);
    });

    it('RT-6 / ADR-0011: rows that moved before Apply refuse the Fill, never rebound to the rows now there', async () => {
        expect.hasAssertions();
        const source = GridSource.from(trades(100), { rowKey: trade => trade.book });
        const { root, intents, refusals } = filled({ source });
        await painted();
        await selectBlock(root);
        runFill(root);
        await painted();
        await dragDown(root);
        source.setSorts([{ column: 'Notional', direction: 'descending' }]);
        await painted();
        barButton(root, 'Apply').click();
        await painted();
        expect([intents, refusals]).toEqual([[], [{ kind: 'paste', reason: 'orderMoved' }]]);
    });

    it('ADR-0700 section 11: a mouse\'s menu has no Fill, the fill handle being its own', async () => {
        expect.hasAssertions();
        const intents: GridFillIntent[] = [];
        const { root } = mount<Trade>({
            columns, rows: trades(100), rowHeight: 24, viewportHeight: 320, viewportWidth: 720, showFillHandle: true,
            onFill: intent => { intents.push(intent); },
        }, { finely: true });
        await painted();
        await selectBlock(root);
        openMenu(root, false);
        expect([menuItems(root).includes('Fill'), intents]).toEqual([false, []]);
    });
});
