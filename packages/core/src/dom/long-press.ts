// A long press by touch (ADR-0036, ADR-0045 Q5, issue #658): a finger held still on the rows opens the Context Menu,
// on every touch platform. Android's browser raises a `contextmenu` after a long press; iOS and iPadOS never do, so
// the grid recognizes the press itself, from the browser's own pointer events, and keeps one open per press whichever
// of the two comes first.

/** How long a finger rests before the press is long: the platforms' own long press, about half a second. */
export const longPressMs = 500;

/** How far a finger may drift, in CSS pixels, and still be resting: past it the press is a pan or a drag. */
export const longPressSlopPx = 10;

/** What the recognizer is told by the grid. */
export interface LongPressHandlers<Press> {
    /** Reads a touch's press where it was made, before anything moves the page: what a long press of it opens on, or
     * `undefined` where a long press there means nothing (a button, a checkbox, a press handed over). */
    readonly read: (event: PointerEvent) => Press | undefined;
    /** A press held long and still: open what it opens. Called once per press. */
    readonly open: (press: Press) => void;
    /** The browser raised its own `contextmenu` for the press while it was timed (Android): the press as read where it
     * was made, for the grid's answer to that event to open on, ahead of it. */
    readonly raised: (press: Press) => void;
}

/** The one press being timed: its pointer, where it began, what it read, and its timer. */
interface Candidate<Press> {
    readonly pointerId: number;
    readonly x: number;
    readonly y: number;
    readonly press: Press;
    readonly timer: ReturnType<typeof setTimeout>;
}

/**
 * Recognizes a long press by touch on `element`, the rows' box. A press is a candidate from its `pointerdown` until
 * its finger lifts, the browser takes it for a pan (`pointercancel`), it drifts past the slop, a second finger
 * lands, or `cancel` is called (a scroll). A candidate that lasts `longPressMs` opens once. The browser's own
 * `contextmenu` for that press, before or after, opens nothing more: one that comes first ends the timing and is the
 * grid's to answer; one that comes after is consumed here. The compatibility mouse events a touch raises after its
 * release are refused for a press that opened, so the lifted finger neither selects nor closes the menu.
 *
 * Every listener is on `element` (ADR-0018). The `contextmenu` listener is attached in the capture phase and ahead
 * of the grid's own, so it is heard first.
 */
export class LongPress<Press> {
    readonly #element: HTMLElement;
    readonly #handlers: LongPressHandlers<Press>;
    #candidate: Candidate<Press> | undefined;
    // The pointer of the press that has opened, until the next press begins: its late `contextmenu` (Android's during
    // the hold, Windows' as the finger lifts) and its release's compatibility events are its own, and answered here.
    #opened: number | undefined;
    // Whether the browser raised its own `contextmenu` for the press while it was being timed: the grid answers that
    // one, and the release's compatibility events are refused as for one that opened here.
    #browserRaised = false;

    constructor(element: HTMLElement, handlers: LongPressHandlers<Press>) {
        this.#element = element;
        this.#handlers = handlers;
        element.addEventListener('pointerdown', this.#onDown);
        element.addEventListener('pointermove', this.#onMove);
        element.addEventListener('pointerup', this.#onEnd);
        element.addEventListener('pointercancel', this.#onEnd);
        element.addEventListener('contextmenu', this.#onContextMenu, true);
        element.addEventListener('touchend', this.#onTouchEnd, { passive: false });
    }

    /** Ends the timing of a press under way, if any: the rows moved under the finger. */
    cancel(): void {
        const candidate = this.#candidate;
        if (candidate === undefined) return;
        clearTimeout(candidate.timer);
        this.#candidate = undefined;
    }

    /** Stops hearing, and ends a timing under way. */
    stop(): void {
        this.cancel();
        const element = this.#element;
        element.removeEventListener('pointerdown', this.#onDown);
        element.removeEventListener('pointermove', this.#onMove);
        element.removeEventListener('pointerup', this.#onEnd);
        element.removeEventListener('pointercancel', this.#onEnd);
        element.removeEventListener('contextmenu', this.#onContextMenu, true);
        element.removeEventListener('touchend', this.#onTouchEnd);
    }

    readonly #onDown = (event: PointerEvent): void => {
        // A second finger makes the gesture a pinch or a two-finger pan, never a long press.
        this.cancel();
        this.#opened = undefined;
        this.#browserRaised = false;
        if (event.pointerType !== 'touch' || !event.isPrimary) return;
        const press = this.#handlers.read(event);
        if (press === undefined) return;
        const pointerId = event.pointerId;
        const timer = setTimeout(() => { this.#fire(pointerId); }, longPressMs);
        this.#candidate = { pointerId, x: event.clientX, y: event.clientY, press, timer };
    };

    readonly #onMove = (event: PointerEvent): void => {
        const candidate = this.#candidate;
        if (candidate?.pointerId !== event.pointerId) return;
        if (Math.hypot(event.clientX - candidate.x, event.clientY - candidate.y) > longPressSlopPx) this.cancel();
    };

    readonly #onEnd = (event: PointerEvent): void => {
        if (this.#candidate?.pointerId === event.pointerId) this.cancel();
    };

    #fire(pointerId: number): void {
        const candidate = this.#candidate;
        // A timer whose press ended is cleared; one that still fires for another press means nothing.
        if (candidate?.pointerId !== pointerId) return;
        this.#candidate = undefined;
        this.#opened = pointerId;
        this.#handlers.open(candidate.press);
    }

    readonly #onContextMenu = (event: MouseEvent): void => {
        if (this.#opened !== undefined && raisedByTouch(event)) {
            // This press has opened its menu already: the browser's own, late, opens nothing, the grid's or its own. The
            // menu key's, which is no touch's, is answered as ever.
            event.preventDefault();
            event.stopImmediatePropagation();
            return;
        }
        const candidate = this.#candidate;
        if (candidate !== undefined) {
            // The browser said it first (Android): the grid answers its event, on the press as it was made, and the timer
            // opens nothing more.
            this.cancel();
            this.#browserRaised = true;
            this.#handlers.raised(candidate.press);
        }
    };

    readonly #onTouchEnd = (event: TouchEvent): void => {
        // A finger lifted from a press that opened: the mouse events the browser would raise for it, a press and a
        // click on the cell under it, are not raised.
        if ((this.#opened !== undefined || this.#browserRaised) && event.cancelable) event.preventDefault();
    };
}

/** Whether a `contextmenu` was raised by a touch: Chromium's is a `PointerEvent` naming its pointer, the menu key's
 * names none. A browser whose event names no pointer (WebKit) raises none for a long press at all. */
function raisedByTouch(event: MouseEvent): boolean {
    return !('pointerType' in event) || event.pointerType === 'touch';
}
