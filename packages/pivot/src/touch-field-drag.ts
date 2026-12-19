// The Field List's drag by touch (ADR-0045 Q8/Q12, ADR-0263, ADR-0700 section 13). A finger on a field's or an
// entry's grip, an element of the class `ex-pivot-grip` inside the item the mouse drags, takes the item as the browser's
// own drag would: the item hears `dragstart`, each element of the pane the finger moves onto hears `dragenter` and
// `dragover`, the one it lifts on hears `drop` where its `dragover` took the drag, and the item hears `dragend`. Those
// are the listeners the pane already has for the mouse, the built-in pane's and every Chrome's alike, so a drop by touch
// means what a drop by the mouse means, decided by the same code (ADR-0061, ADR-0390). The element under the finger is
// asked of the browser only while such a drag is on, and only within this pivot's Field List: anything else, the
// report behind a narrow pane included, is outside, and a lift there drops nothing.

/** The class of a grip: the element a touch drag of its field or entry starts from (ADR-0700 section 13). */
export const pivotGripClass = 'ex-pivot-grip';

/** The drag a finger holds. */
interface Held {
    readonly pointerId: number;
    readonly grip: HTMLElement;
    readonly item: HTMLElement;
    readonly data: DataTransfer;
    // The element of the pane under the finger, as last told, and whether its `dragover` took the drag.
    over: Element | undefined;
    takes: boolean;
}

/** Where a drag event says the finger is; a drag ended with no lift says nowhere. */
interface Point {
    readonly clientX: number;
    readonly clientY: number;
}

// One of the browser's drag events, as it would send it to `target`.
function fire(target: Element, type: string, data: DataTransfer, at: Point = { clientX: 0, clientY: 0 }, related?: Element): DragEvent {
    const event = new DragEvent(type, {
        bubbles: true, cancelable: type !== 'dragleave' && type !== 'dragend', composed: true, dataTransfer: data,
        clientX: at.clientX, clientY: at.clientY, relatedTarget: related === undefined ? null : related,
    });
    // An engine that leaves the init's data out still hands the listeners the drag's data.
    if (event.dataTransfer !== data) Object.defineProperty(event, 'dataTransfer', { value: data });
    target.dispatchEvent(event);
    return event;
}

/**
 * Hears the grips of the Field List standing in `box`, until `signal` aborts. A drag a second contact, the browser's
 * cancellation or the grip's removal interrupts drops nothing (ADR-0045 Q20).
 */
export function hearTouchGrips(box: HTMLElement, signal: AbortSignal): void {
    let held: Held | undefined;
    const document = box.ownerDocument;
    // The element of the pane under the point, or none where the point is outside it.
    const paneAt = (at: Point): Element | undefined => {
        const found = document.elementFromPoint(at.clientX, at.clientY);
        return found !== null && box.contains(found) ? found : undefined;
    };
    const follow = (drag: Held, at: PointerEvent): void => {
        const under = paneAt(at);
        if (under !== drag.over) {
            // Onto another element of the pane, or off the pane: there the box itself hears the entry, which no Area
            // holds, so no Area stays marked.
            fire(under ?? box, 'dragenter', drag.data, at, drag.over);
            if (drag.over !== undefined) fire(drag.over, 'dragleave', drag.data, at, under);
            drag.over = under;
        }
        drag.takes = under !== undefined && fire(under, 'dragover', drag.data, at).defaultPrevented;
    };
    const end = (drag: Held, lift: PointerEvent | undefined): void => {
        held = undefined;
        drag.grip.removeEventListener('pointermove', moved);
        drag.grip.removeEventListener('pointerup', lifted);
        drag.grip.removeEventListener('pointercancel', cancelled);
        drag.grip.removeEventListener('lostpointercapture', cancelled);
        document.removeEventListener('pointerdown', another, true);
        if (lift !== undefined) {
            follow(drag, lift);
            if (drag.over !== undefined && drag.takes) fire(drag.over, 'drop', drag.data, lift);
        }
        if (lift === undefined) fire(drag.item, 'dragend', drag.data);
        else fire(drag.item, 'dragend', drag.data, lift);
    };
    const moved = (event: PointerEvent): void => {
        if (held?.pointerId === event.pointerId) follow(held, event);
    };
    const lifted = (event: PointerEvent): void => {
        if (held?.pointerId === event.pointerId) end(held, event);
    };
    const cancelled = (event: PointerEvent): void => {
        if (held?.pointerId === event.pointerId) end(held, undefined);
    };
    // A second contact anywhere stops the drag: it lands nowhere (Q20). Heard only while a drag is on.
    const another = (event: PointerEvent): void => {
        if (held !== undefined && event.pointerId !== held.pointerId) end(held, undefined);
    };
    box.addEventListener('pointerdown', event => {
        // The mouse drags the item itself, as the browser's drag and drop.
        if (event.pointerType === 'mouse' || held !== undefined || !(event.target instanceof Element)) return;
        const grip = event.target.closest<HTMLElement>(`.${pivotGripClass}`);
        const item = grip === null ? undefined : draggedBy(grip, box);
        if (grip === null || item === undefined) return;
        // The finger pans nothing and selects nothing; the grip takes it wherever it goes.
        event.preventDefault();
        const data = new DataTransfer();
        // An item that refuses the drag, a place a newer layout gave another field, is not dragged.
        if (fire(item, 'dragstart', data, event).defaultPrevented) return;
        held = { pointerId: event.pointerId, grip, item, data, over: undefined, takes: false };
        grip.setPointerCapture(event.pointerId);
        grip.addEventListener('pointermove', moved);
        grip.addEventListener('pointerup', lifted);
        grip.addEventListener('pointercancel', cancelled);
        grip.addEventListener('lostpointercapture', cancelled);
        document.addEventListener('pointerdown', another, true);
    }, { signal });
    // A pivot taken down mid-drag ends it.
    signal.addEventListener('abort', () => { if (held !== undefined) end(held, undefined); });
}

// The item a grip drags: the nearest element around it, inside the pane, that the browser would drag.
function draggedBy(grip: HTMLElement, box: HTMLElement): HTMLElement | undefined {
    for (let at = grip.parentElement; at !== null && at !== box && box.contains(at); at = at.parentElement) {
        if (at.draggable) return at;
    }
    return undefined;
}
