// @vitest-environment happy-dom
// Layer 1, issue #577 (ADR-0090's note of 2026-12-08): what the grid asks of an element or an event, it asks of the
// value and not of the window its script runs in. A grid drawn in a window its page opened holds that window's
// elements, each an instance of that window's interfaces and of none of this one's; before the note the script's own
// `HTMLInputElement` said the Cell Editor's field was no input, and the edit threw. Layer 3 holds the same in two real
// windows (popout.spec.mjs); here, the other window's interfaces are another realm's classes of the same names, which
// is all that tells two windows' interfaces apart.
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { isA } from '../src/dom/any-window';

/** What another window makes: values whose interfaces carry the browser's names and are none of this window's. */
const otherWindow = runInNewContext(`
    class EventTarget {}
    class Node extends EventTarget {}
    class Element extends Node {}
    class HTMLElement extends Element {}
    class HTMLInputElement extends HTMLElement {}
    class HTMLDivElement extends HTMLElement {}
    class Event {}
    class UIEvent extends Event {}
    class MouseEvent extends UIEvent {}
    class PointerEvent extends MouseEvent {}
    class KeyboardEvent extends UIEvent {}
    class DOMException extends Error {}
    ({ input: new HTMLInputElement(), div: new HTMLDivElement(), press: new PointerEvent(), key: new KeyboardEvent(), aborted: new DOMException() })
`) as { readonly input: unknown; readonly div: unknown; readonly press: unknown; readonly key: unknown; readonly aborted: unknown };

describe('isA, the interface of a value from any window', () => {
    it('#577: an element of another window is the interfaces it has there, which this window\'s own deny it (ADR-0090)', () => {
        expect(otherWindow.input instanceof HTMLInputElement, 'this window\'s interface does not know the other\'s field').toBe(false);
        expect(isA(otherWindow.input, 'HTMLInputElement')).toBe(true);
        expect(isA(otherWindow.input, 'HTMLElement')).toBe(true);
        expect(isA(otherWindow.input, 'Element')).toBe(true);
        expect(isA(otherWindow.input, 'Node')).toBe(true);
        expect(isA(otherWindow.input, 'HTMLTextAreaElement')).toBe(false);
        expect(isA(otherWindow.div, 'HTMLElement')).toBe(true);
        expect(isA(otherWindow.div, 'HTMLInputElement')).toBe(false);
    });

    it('#577: an event of another window is the interfaces it has there, a pointer\'s press a mouse\'s too (ADR-0090)', () => {
        expect(isA(otherWindow.press, 'MouseEvent')).toBe(true);
        expect(isA(otherWindow.press, 'KeyboardEvent')).toBe(false);
        expect(isA(otherWindow.key, 'KeyboardEvent')).toBe(true);
        expect(isA(otherWindow.key, 'MouseEvent')).toBe(false);
        expect(isA(otherWindow.aborted, 'DOMException')).toBe(true);
    });

    it('#577: an element and an event of this window are what instanceof said they were (ADR-0090)', () => {
        const input = document.createElement('input');
        const area = document.createElement('textarea');
        const text = document.createTextNode('text');
        for (const [value, kind, holds] of [
            [input, 'HTMLInputElement', true], [input, 'HTMLElement', true], [input, 'Element', true], [input, 'Node', true],
            [input, 'HTMLTextAreaElement', false], [area, 'HTMLTextAreaElement', true], [area, 'HTMLInputElement', false],
            [document.createElement('select'), 'HTMLSelectElement', true], [document.createElement('button'), 'HTMLButtonElement', true],
            [document.createElement('a'), 'HTMLAnchorElement', true], [text, 'Node', true], [text, 'Element', false],
            [document, 'Node', true], [document, 'Element', false],
            [new KeyboardEvent('keydown'), 'KeyboardEvent', true], [new KeyboardEvent('keydown'), 'MouseEvent', false],
            [new MouseEvent('mousedown'), 'MouseEvent', true], [new PointerEvent('pointerdown'), 'MouseEvent', true],
            [new InputEvent('beforeinput'), 'InputEvent', true], [new Event('input'), 'InputEvent', false],
            [new Event('keydown'), 'KeyboardEvent', false], [new DOMException('stopped', 'AbortError'), 'DOMException', true],
            [new Error('stopped'), 'DOMException', false],
        ] as const) {
            expect(isA(value, kind), `${Object.prototype.toString.call(value)} as ${kind}`).toBe(holds);
        }
    });

    it('#577: what is no object of the browser\'s is none of its interfaces, whatever it says of itself (ADR-0090)', () => {
        const others: readonly unknown[] = [undefined, null, 0, 'input', true, {}, [], { nodeType: 1, localName: 'input' }, { constructor: { name: 'Node' } }, () => undefined];
        others.forEach((value, at) => {
            expect(isA(value, 'Node'), `value ${at}, a ${typeof value}`).toBe(false);
            expect(isA(value, 'HTMLInputElement'), `value ${at}, a ${typeof value}`).toBe(false);
        });
    });
});
