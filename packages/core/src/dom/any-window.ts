/** The browser's interfaces the grid asks a value about, by the name the browser gives each. */
interface BrowserInterfaces {
    readonly Node: Node;
    readonly Document: Document;
    readonly Element: Element;
    readonly HTMLElement: HTMLElement;
    readonly SVGElement: SVGElement;
    readonly HTMLInputElement: HTMLInputElement;
    readonly HTMLTextAreaElement: HTMLTextAreaElement;
    readonly HTMLSelectElement: HTMLSelectElement;
    readonly HTMLButtonElement: HTMLButtonElement;
    readonly HTMLAnchorElement: HTMLAnchorElement;
    readonly ShadowRoot: ShadowRoot;
    readonly KeyboardEvent: KeyboardEvent;
    readonly MouseEvent: MouseEvent;
    readonly InputEvent: InputEvent;
    readonly CompositionEvent: CompositionEvent;
    readonly ClipboardEvent: ClipboardEvent;
    readonly DOMException: DOMException;
}

/** Whether `value` is the browser's `kind`, whichever window made it: what `value instanceof HTMLInputElement` asks,
 * without asking it of one window.
 *
 * Every window has interfaces of its own. `instanceof` reads the one of the window the script runs in, and a grid
 * drawn in a window its page opened holds that window's elements and hears its events (ADR-0090's note of
 * 2026-12-08, issue #577): there the script's own `HTMLInputElement` answers `false` for the very field the grid
 * made, and a check that guards a press or a key answers `false` without a word. So the answer is read from the
 * value: the name of each interface on its prototype chain, which is one name in every window. No window is the
 * right one to ask instead: an element made in one window and moved into another's document keeps the first window's
 * interfaces (Chromium 158, measured 2026-12-08), and an event a script makes is its own window's wherever it is
 * dispatched. `npm run lint` refuses the `instanceof` (CONVENTIONS.md). */
export function isA<K extends keyof BrowserInterfaces>(value: unknown, kind: K): value is BrowserInterfaces[K] {
    if (typeof value !== 'object' || value === null) return false;
    for (let prototype: unknown = Object.getPrototypeOf(value); prototype !== null; prototype = Object.getPrototypeOf(prototype)) {
        if (namedInterface(prototype) === kind) return true;
    }
    return false;
}

/** The name of the interface `prototype` is the prototype of, where it is one's. */
function namedInterface(prototype: unknown): string | undefined {
    if (typeof prototype !== 'object' || prototype === null || !Object.hasOwn(prototype, 'constructor')) return undefined;
    const made: unknown = Reflect.get(prototype, 'constructor');
    return typeof made === 'function' ? made.name : undefined;
}
