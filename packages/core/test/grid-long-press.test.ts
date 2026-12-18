// @vitest-environment happy-dom
// Layer 2: a long press by touch opens the Context Menu on every touch platform (ADR-0036, ADR-0045 Q5, RT-3,
// issue #658). iOS and iPadOS raise no contextmenu for a long press, so the grid recognizes it from the browser's
// pointer events; Android raises one, and the menu still opens once. A press that becomes a pan, a drag, a pinch or a
// lift opens nothing, and the release of a press that opened neither selects nor closes the menu.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defined } from '../src/must';
import type { GridCommand, GridContextMenuContext } from '../src/dom/grid-command';
import type { GridOptions } from '../src/dom/grid-view';
import type { GridSelection } from '../src/selection/selection';
import { longPressMs, longPressSlopPx } from '../src/dom/long-press';
import { columns, mount, painted, q, trades, type Trade } from './grid-harness';

const base = { columns, rows: trades(100), rowHeight: 24, viewportHeight: 320, viewportWidth: 720 } as const;

// Rows of 24 px under a header of 24; Book is 120 px wide and Notional 100.
const rowY = (row: number): number => (row * 24) + 5;

interface Touch {
    readonly pointerId?: number;
    readonly pointerType?: string;
    readonly isPrimary?: boolean;
}

/** A pointer event of `type` on the rows' box at (x, y) in its offsets, the client point the same. */
function pointer(root: HTMLElement, type: string, x: number, y: number, { pointerId = 1, pointerType = 'touch', isPrimary = true }: Touch = {}): MouseEvent {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: x, clientY: y });
    Object.defineProperty(event, 'offsetX', { value: x });
    Object.defineProperty(event, 'offsetY', { value: y });
    Object.defineProperty(event, 'pointerId', { value: pointerId });
    Object.defineProperty(event, 'pointerType', { value: pointerType });
    Object.defineProperty(event, 'isPrimary', { value: isPrimary });
    q(root, '.ex-viewport').dispatchEvent(event);
    return event;
}

/** The browser's own contextmenu: Chromium's for a long touch names the touch, the menu key's names no pointer. */
function contextMenu(root: HTMLElement, x: number, y: number, pointerType = 'touch'): MouseEvent {
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 0 });
    Object.defineProperty(event, 'offsetX', { value: x });
    Object.defineProperty(event, 'offsetY', { value: y });
    Object.defineProperty(event, 'pointerType', { value: pointerType });
    q(root, '.ex-viewport').dispatchEvent(event);
    return event;
}

/** The finger lifting: `touchend`, with no finger left on the screen. */
function lift(root: HTMLElement): Event {
    const event = new Event('touchend', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'touches', { value: [] });
    q(root, '.ex-viewport').dispatchEvent(event);
    return event;
}

const menu = (root: HTMLElement): HTMLElement | null => root.querySelector<HTMLElement>(':scope > .ex-popover[role=menu]');

function heard(options: Partial<GridOptions<Trade>> = {}): {
    readonly root: HTMLElement;
    readonly view: ReturnType<typeof mount<Trade>>['view'];
    readonly selection: () => GridSelection;
    readonly opened: GridContextMenuContext<Trade>[];
} {
    let selection: GridSelection | undefined;
    const opened: GridContextMenuContext<Trade>[] = [];
    const commands = (context: GridContextMenuContext<Trade>): readonly GridCommand[] => {
        opened.push(context);
        return [{ id: 'open-trade', enabled: true, invoke: () => undefined }];
    };
    const { root, view } = mount<Trade>({ ...base, onSelectionChanged: next => { selection = next; }, contextCommands: commands, ...options });
    return { root, view, selection: () => defined(selection, 'the Selection heard'), opened };
}

describe('a long press by touch opens the Context Menu (ADR-0036, ADR-0045 Q5, RT-3, issue #658)', () => {
    beforeEach(() => { vi.useFakeTimers(); });
    afterEach(() => { vi.useRealTimers(); });

    it('held still, it opens once on the pressed cell, selecting it first when it lies outside the Selection', async () => {
        const { root, selection, opened } = heard();
        await painted();
        pointer(root, 'pointerdown', 150, rowY(4));
        vi.advanceTimersByTime(longPressMs - 1);
        await painted();
        expect(menu(root)).toBeNull();
        vi.advanceTimersByTime(1);
        await painted();
        expect(menu(root)).not.toBeNull();
        expect([selection().focus, opened.length, defined(opened[0], 'the context').row]).toEqual([{ row: 4, column: 1 }, 1, { book: 'Book-4', notional: 4000 }]);
    });

    it('inside the Selection, the Selection stands', async () => {
        const { root, selection } = heard();
        await painted();
        // A block made by the mouse: a press, then a press with Shift.
        pointer(root, 'mousedown', 10, rowY(1));
        const shifted = new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, shiftKey: true });
        Object.defineProperty(shifted, 'offsetX', { value: 150 });
        Object.defineProperty(shifted, 'offsetY', { value: rowY(3) });
        q(root, '.ex-viewport').dispatchEvent(shifted);
        await painted();
        const block = selection().ranges;
        pointer(root, 'pointerdown', 150, rowY(2));
        vi.advanceTimersByTime(longPressMs);
        await painted();
        expect([menu(root) !== null, selection().ranges]).toEqual([true, block]);
    });

    it('a press that lifts, drifts past the slop, is taken for a pan, scrolls the rows or meets a second finger opens nothing', async () => {
        const { root, opened } = heard();
        await painted();
        const ended: readonly (() => void)[] = [
            () => { pointer(root, 'pointerup', 150, rowY(4)); },
            () => { pointer(root, 'pointermove', 150 + longPressSlopPx + 1, rowY(4)); },
            () => { pointer(root, 'pointercancel', 150, rowY(4)); },
            () => {
                const scroller = q(root, '.ex-scroller');
                scroller.scrollTop = 48;
                scroller.dispatchEvent(new Event('scroll'));
            },
            () => { pointer(root, 'pointerdown', 300, rowY(6), { pointerId: 2, isPrimary: false }); },
        ];
        for (const end of ended) {
            pointer(root, 'pointerdown', 150, rowY(4));
            vi.advanceTimersByTime(longPressMs / 2);
            end();
            vi.advanceTimersByTime(longPressMs);
            await painted();
        }
        expect([opened.length, menu(root)]).toEqual([0, null]);
        // A finger that drifts inside the slop is still resting.
        pointer(root, 'pointerdown', 150, rowY(4));
        pointer(root, 'pointermove', 150 + longPressSlopPx, rowY(4));
        vi.advanceTimersByTime(longPressMs);
        await painted();
        expect(opened.length).toBe(1);
    });

    it('a mouse or a pen held down opens nothing: only a finger presses long', async () => {
        const { root, opened } = heard();
        await painted();
        for (const pointerType of ['mouse', 'pen']) {
            pointer(root, 'pointerdown', 150, rowY(4), { pointerType });
            vi.advanceTimersByTime(longPressMs * 2);
        }
        await painted();
        expect(opened.length).toBe(0);
    });

    it('Android\'s own contextmenu, before the timer or after it, opens the menu once', async () => {
        const { root, opened } = heard();
        await painted();
        // Before: the grid answers the browser's event, and the timer opens nothing more.
        pointer(root, 'pointerdown', 150, rowY(4));
        vi.advanceTimersByTime(longPressMs - 20);
        const first = contextMenu(root, 150, rowY(4));
        vi.advanceTimersByTime(longPressMs);
        await painted();
        expect([first.defaultPrevented, opened.length, menu(root) !== null]).toEqual([true, 1, true]);
        expect(lift(root).defaultPrevented).toBe(true);

        // After: the timer opened it, and the browser's late event opens nothing, and shows no menu of its own.
        pointer(root, 'pointerdown', 10, rowY(7));
        vi.advanceTimersByTime(longPressMs);
        await painted();
        const late = contextMenu(root, 10, rowY(7));
        await painted();
        expect([late.defaultPrevented, opened.length, menu(root) !== null]).toEqual([true, 2, true]);
    });

    it('the finger lifting from a press that opened raises no mouse press or click, and no second menu; a plain tap\'s does', async () => {
        const { root, opened } = heard();
        await painted();
        pointer(root, 'pointerdown', 150, rowY(4));
        vi.advanceTimersByTime(longPressMs);
        await painted();
        pointer(root, 'pointerup', 150, rowY(4));
        expect(lift(root).defaultPrevented).toBe(true);
        expect(menu(root)).not.toBeNull();
        // A contextmenu the browser raises as the finger lifts, as Chromium does on Windows, is the same press's: one menu.
        const late = contextMenu(root, 150, rowY(4));
        await painted();
        expect([late.defaultPrevented, opened.length]).toEqual([true, 1]);
        // The menu key is no touch: it opens the menu as ever.
        contextMenu(root, 150, rowY(4), '');
        await painted();
        expect(opened.length).toBe(2);
        // The press is over: a tap after it is a tap.
        pointer(root, 'pointerdown', 10, rowY(6));
        pointer(root, 'pointerup', 10, rowY(6));
        expect(lift(root).defaultPrevented).toBe(false);
    });

    it('Android\'s contextmenu, coming first, is answered on the cell the finger landed on, not the one under it now', async () => {
        const { root, selection } = heard();
        await painted();
        pointer(root, 'pointerdown', 150, rowY(4));
        vi.advanceTimersByTime(longPressMs - 20);
        // The event's own point names another cell, as it would once the rows had scrolled under it.
        contextMenu(root, 10, rowY(8));
        await painted();
        expect(selection().focus).toEqual({ row: 4, column: 1 });
    });

    it('rows reordered under a resting finger open nothing: the press was made over other rows (spine rule 6)', async () => {
        const { root, view } = heard();
        await painted();
        pointer(root, 'pointerdown', 150, rowY(4));
        vi.advanceTimersByTime(longPressMs / 2);
        view.update({ ...base, rows: trades(100).toReversed() });
        await painted();
        vi.advanceTimersByTime(longPressMs);
        await painted();
        expect(menu(root)).toBeNull();
    });

    it('the grid destroyed while a press is timed opens nothing, and hears no more', async () => {
        const { root, view, opened } = heard();
        await painted();
        const viewport = q(root, '.ex-viewport');
        pointer(root, 'pointerdown', 150, rowY(4));
        view.destroy();
        vi.advanceTimersByTime(longPressMs);
        await painted();
        const late = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
        viewport.dispatchEvent(late);
        expect([opened.length, late.defaultPrevented]).toEqual([0, false]);
    });
});
