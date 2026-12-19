// The gesture recogniser of the touch path (ADR-0260, ADR-0700 section 1): it takes a touch pointer's facts, as
// the browser reports them, and says which candidate they make. It decides no command, reads no layout and knows
// no cell: what a candidate means is the product's view's, over the geometry it holds, in its Input Order.

/** The numbers ADR-0700 section 6 settles: movement in CSS pixels, time in milliseconds. */
export const touchParameters = Object.freeze({
    /** Movement from the press that ends a tap or a long-press candidate. */
    slopPx: 10,
    /** How long a contact is held, without that movement, before it is a long press. */
    longPressMs: 500,
    /** How soon a second tap must follow the first to make a double tap. */
    doubleTapMs: 350,
    /** How near the first a second tap must land to make a double tap. */
    doubleTapPx: 24,
    /** The side of the square a finger takes the Selection Handle in. */
    selectionHandleGrabPx: 40,
    /** The side of the Selection Handle's dot, drawn at the centre of that square. */
    selectionHandleDotPx: 14,
});

/** What the browser says of one touch contact at one moment. */
export interface TouchFact {
    readonly pointerId: number;
    /** The contact's place, in any frame that does not move during a gesture: client coordinates. */
    readonly x: number;
    readonly y: number;
    /** The event's time stamp. */
    readonly time: number;
}

/** A candidate the facts make: a tap, the second tap of a double tap, or a long press. A pan is the browser's,
 * and makes none. */
export type TouchCandidate = { readonly kind: 'tap' | 'doubleTap' | 'longPress'; readonly pointerId: number };

/** Starts a timer and answers how to stop it. */
export type TouchTimer = (ms: number, run: () => void) => () => void;

interface Contact {
    readonly pointerId: number;
    readonly x: number;
    readonly y: number;
    readonly time: number;
    stopTimer: (() => void) | undefined;
    /** Still a candidate: no movement past the slop, no second contact, not taken by a pan. */
    live: boolean;
}

/**
 * One instance's recogniser. Fed `down`, `move`, `up` and `cancel` for touch pointers only; a long press is told to
 * `onLongPress` as its time runs out, and `up` answers a tap or a double tap. A second contact ends the candidate:
 * two fingers are a pinch, the browser's. A cancelled candidate does nothing when its timer runs out (ADR-0045).
 */
export class TouchGestures {
    readonly #timer: TouchTimer;
    readonly #onLongPress: (candidate: TouchCandidate) => void;
    #contact: Contact | undefined;
    // Another contact is down beside the first: nothing it or the first does is a candidate until every one is up.
    readonly #extra = new Set<number>();
    // The last tap, which a second may make a double tap of.
    #lastTap: { readonly x: number; readonly y: number; readonly time: number } | undefined;

    constructor(timer: TouchTimer, onLongPress: (candidate: TouchCandidate) => void) {
        this.#timer = timer;
        this.#onLongPress = onLongPress;
    }

    /** Whether a touch contact is down. */
    get active(): boolean {
        return this.#contact !== undefined || this.#extra.size > 0;
    }

    /** A contact pressed. */
    down(fact: TouchFact): void {
        const first = this.#contact;
        if (first !== undefined || this.#extra.size > 0) {
            this.#extra.add(fact.pointerId);
            if (first !== undefined) this.#end(first);
            this.#lastTap = undefined;
            return;
        }
        const contact: Contact = { pointerId: fact.pointerId, x: fact.x, y: fact.y, time: fact.time, stopTimer: undefined, live: true };
        contact.stopTimer = this.#timer(touchParameters.longPressMs, () => {
            contact.stopTimer = undefined;
            if (!contact.live || this.#contact !== contact) return;
            contact.live = false;
            this.#lastTap = undefined;
            this.#onLongPress({ kind: 'longPress', pointerId: contact.pointerId });
        });
        this.#contact = contact;
    }

    /** A contact moved. Past the slop it is no tap and no long press. */
    move(fact: TouchFact): void {
        const contact = this.#contact;
        if (contact?.pointerId !== fact.pointerId || !contact.live) return;
        if (Math.hypot(fact.x - contact.x, fact.y - contact.y) > touchParameters.slopPx) this.#end(contact);
    }

    /** A contact lifted: a tap or a double tap where it was still a candidate. */
    up(fact: TouchFact): TouchCandidate | undefined {
        if (this.#extra.delete(fact.pointerId)) return undefined;
        const contact = this.#contact;
        if (contact?.pointerId !== fact.pointerId) return undefined;
        this.#contact = undefined;
        const live = contact.live && Math.hypot(fact.x - contact.x, fact.y - contact.y) <= touchParameters.slopPx;
        this.#end(contact);
        if (!live) return undefined;
        const last = this.#lastTap;
        if (last !== undefined && contact.time - last.time <= touchParameters.doubleTapMs
            && Math.hypot(contact.x - last.x, contact.y - last.y) <= touchParameters.doubleTapPx) {
            this.#lastTap = undefined;
            return { kind: 'doubleTap', pointerId: fact.pointerId };
        }
        this.#lastTap = { x: contact.x, y: contact.y, time: fact.time };
        return { kind: 'tap', pointerId: fact.pointerId };
    }

    /** The browser cancelled a contact: it took the gesture for a pan or a pinch, or lost it. Never a release. */
    cancel(pointerId: number): void {
        this.#extra.delete(pointerId);
        const contact = this.#contact;
        if (contact?.pointerId !== pointerId) return;
        this.#contact = undefined;
        this.#end(contact);
        this.#lastTap = undefined;
    }

    /** Ends the candidate a long press would make now: the browser raised its own menu for the contact, which the grid
     * answers as its long press (ADR-0700 section 6). Answers whether a candidate was live. */
    pressLongNow(): TouchCandidate | undefined {
        const contact = this.#contact;
        if (contact === undefined || !contact.live) return undefined;
        this.#end(contact);
        this.#lastTap = undefined;
        return { kind: 'longPress', pointerId: contact.pointerId };
    }

    /** Forgets everything: the instance is going. */
    stop(): void {
        if (this.#contact !== undefined) this.#end(this.#contact);
        this.#contact = undefined;
        this.#extra.clear();
        this.#lastTap = undefined;
    }

    #end(contact: Contact): void {
        contact.live = false;
        contact.stopTimer?.();
        contact.stopTimer = undefined;
    }
}
