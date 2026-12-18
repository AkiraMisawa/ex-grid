// What the browser tells the grid (ADR-0350 section 6): the grid is told when something the browser
// knows has changed, and never measures it on the path to a paint. Each report is the C# core's
// allowlisted one, kept to the same shape: a ResizeObserver for the Scrollbar Gutter and the Viewport's
// own size (ADR-0013, ADR-0028), one for the Layout Ceiling (ADR-0053), and a media query on the current
// resolution for the Device Pixel (ADR-0090), and the clipboard's own change for the Copied Range
// (ADR-0170, ADR-0021's clipboard entry). A layer-2 test hands in its own, and tells by hand.

import type { CopyFlavours } from '../clipboard/clipboard-data';
import type { VisualRect } from './menu-popover';
import { isA } from './any-window';
import { familyNames, measuredGlyphs, measuredWeights, runLength, type FontKey, type FontReading, type WeightReading } from '../columns/measured-font';
import type { GridClock } from '../source/grid-clock';
import { systemClock } from '../source/grid-clock';

/** The Scrollbar Gutter and the scroller's content box, as one report. */
export interface ViewportReport {
    /** What a vertical scrollbar takes out of the scroller's width. */
    readonly gutterWidthPx: number;
    /** What a horizontal scrollbar takes out of its height. */
    readonly gutterHeightPx: number;
    /** The content box's width: under a Stretch width, the Viewport's width. */
    readonly contentWidthPx: number;
    /** The content box's height: under a Stretch height, the Viewport's height. */
    readonly contentHeightPx: number;
}

/** The browser's word that faces loaded or failed to (ADR-0630 section 4). */
export interface FontLoadReport {
    /** Whether the faces loaded or failed to. */
    readonly outcome: 'loaded' | 'failed';
    /** The families of the faces, unquoted and in lower case. */
    readonly families: readonly string[];
    /** The browser's event, the same object for every grid that hears it: a ledger measures once per cause. */
    readonly cause: object;
}

// One flavour of what the clipboard holds, read from the first item that carries it: an empty string where none does.
async function clipboardFlavour(items: readonly ClipboardItem[], type: string): Promise<string> {
    const item = items.find(each => each.types.includes(type));
    return item === undefined ? '' : (await item.getType(type)).text();
}

/** Where the grid hears what the browser knows. Each `observe…` returns what stops hearing it. */
export interface BrowserReports {
    /** Hears the scroller's gutter and content box: once when it is first laid out, then on each change. */
    observeViewport(scroller: HTMLElement, tell: (report: ViewportReport) => void): () => void;
    /** Hears the height the probe's tallest element is laid out at: the Layout Ceiling. */
    observeCeiling(probe: HTMLElement, tell: (ceilingPx: number) => void): () => void;
    /** Hears the Device Pixel's size in `element`'s window, which need not be the script's (a window the page
     * opened has a scale of its own): at once, then whenever that window's scale or zoom moves it. The window is
     * the one `element` is in as this is called, which is as the grid is created: a grid moved into another
     * document is destroyed and created again there (ADR-0090). */
    observeDevicePixel(element: HTMLElement, tell: (devicePixelRatio: number) => void): () => void;
    /** The clock the settle delay after a fling runs on (ADR-0004), the announcement's (ADR-0033), and the Change Highlight's (ADR-0068). */
    readonly clock: GridClock;
    /** Calls `callback` before the next frame of `element`'s window is painted; the answer cancels the call
     * if it has not run. A reveal's repaint moves the offset in the frames after the reveal's (ADR-0012). */
    nextFrame(element: HTMLElement, callback: () => void): () => void;
    /** Calls `callback` once the browser has laid out what was written to `element`'s document and told any box it
     * changed through `observeViewport`, or found none changed; the answer cancels the call if it has not run
     * (ADR-0220). It may run before it answers, where nothing is laid out. */
    afterLayout(element: HTMLElement, callback: () => void): () => void;
    /** Whether Meta is this platform's primary modifier, as Command is on an Apple platform: only the
     * browser can answer it (ADR-0012). */
    metaIsPrimary(): boolean;
    /**
     * Writes a copy to the clipboard by the asynchronous route (ADR-0005), started now, inside the gesture,
     * while its flavours are still being gathered: Chrome takes a promise as a clipboard item's value. Answers
     * whether anything was written, `false` when the flavours came to nothing, and the clipboard holds what
     * it held; a write the browser refuses rejects with the browser's error.
     */
    writeClipboard(element: HTMLElement, flavours: Promise<CopyFlavours | undefined>): Promise<boolean>;
    /**
     * Reads the clipboard by the asynchronous route, started now, inside the gesture that asked (a menu's Paste,
     * ADR-0700 section 5): its plain text and its HTML, an empty string for a flavour it does not hold. A read the
     * browser refuses (a permission denied, a paste callout dismissed) answers `undefined`; it is never guessed.
     */
    readClipboard(element: HTMLElement): Promise<{ readonly text: string; readonly html: string } | undefined>;
    /**
     * Whether the browser reports a pointer that points finely and hovers, a mouse's or a trackpad's, read once as the
     * grid is made (ADR-0260): the first presentation of the handles, never an inventory of the hardware. `undefined`
     * where the browser cannot answer, which the grid takes as touch (ADR-0045 Q24).
     */
    pointsFinely(element: HTMLElement): boolean | undefined;
    /**
     * Tells the visual viewport's rectangle in the layout viewport's coordinates now, and again each time the browser
     * reports it resized or scrolled, a software keyboard or a pinch included, until the answer is called (ADR-0262).
     * A browser with no visual viewport tells the window's inner size at the origin, once.
     */
    observeVisualViewport(element: HTMLElement, tell: (rect: VisualRect) => void): () => void;
    /** Hears each change of the clipboard, by any write, the grid's own included (ADR-0170), told with the change
     * itself, which every grid of the document hears alike: `undefined` where the browser cannot say the
     * clipboard changed, and the grid then outlines no copy. */
    observeClipboard(element: HTMLElement, tell: (change: object) => void): (() => void) | undefined;
    /** Reads `key`'s glyphs as `element`'s document lays them out (ADR-0630 section 2): the one measurement the grid
     * makes, once per Font Key and document, never on the path to a paint and never of a cell. */
    readFont(element: HTMLElement, key: FontKey): FontReading;
    /** Whether every face of `key` that `element`'s document declares has loaded, at each weight the grid paints:
     * `false` while one is still to load, so a reading taken now is the fallback's (ADR-0630 section 4). */
    fontSettled(element: HTMLElement, key: FontKey): boolean;
    /** Hears `element`'s document's fonts load or fail to (ADR-0630 section 4). */
    observeFontLoading(element: HTMLElement, tell: (report: FontLoadReport) => void): () => void;
}

/**
 * Tells from a task of its own, queued once however many notifications come before it runs and carrying
 * the latest values: a report told from inside a ResizeObserver's callback repaints in the observation that
 * caused it, and the browser reports the loop on `window` (CON-4).
 */
function toldAfterTheObservation(tell: () => void): () => void {
    let queued = false;
    return () => {
        if (queued) return;
        queued = true;
        setTimeout(() => {
            queued = false;
            tell();
        }, 0);
    };
}

/** The window `element` is in, which need not be the one this script runs in: a page may draw a grid in a window
 * it opened. A document that no window shows has none, and is refused, saying `lacking` what it leaves the grid
 * without. */
function windowOf(element: HTMLElement, lacking: string): Window & typeof globalThis {
    const view = element.ownerDocument.defaultView;
    if (view === null) throw new Error(`The grid's element is in a document with no window: ${lacking}.`);
    return view;
}

/** The browser's own reports. */
export const browserReports: BrowserReports = Object.freeze({
    observeViewport(scroller: HTMLElement, tell: (report: ViewportReport) => void): () => void {
        let last: ViewportReport | undefined;
        let latest: ViewportReport | undefined;
        const told = toldAfterTheObservation(() => {
            if (latest !== undefined) tell(latest);
        });
        const observer = new ResizeObserver(entries => {
            const entry = entries.at(-1);
            const border = entry?.borderBoxSize[0];
            const content = entry?.contentBoxSize[0];
            if (border === undefined || content === undefined) return;
            // `.ex-scroller` has no border and no padding, so what the border box has and the content box
            // does not is the scrollbar (ADR-0013).
            const report = Object.freeze({
                gutterWidthPx: Math.max(0, border.inlineSize - content.inlineSize),
                gutterHeightPx: Math.max(0, border.blockSize - content.blockSize),
                contentWidthPx: content.inlineSize,
                contentHeightPx: content.blockSize,
            });
            if (last !== undefined && last.gutterWidthPx === report.gutterWidthPx && last.gutterHeightPx === report.gutterHeightPx
                && last.contentWidthPx === report.contentWidthPx && last.contentHeightPx === report.contentHeightPx) {
                return;
            }
            last = report;
            latest = report;
            told();
        });
        observer.observe(scroller, { box: 'content-box' });
        return () => { observer.disconnect(); };
    },
    observeCeiling(probe: HTMLElement, tell: (ceilingPx: number) => void): () => void {
        let ceiling = -1;
        const told = toldAfterTheObservation(() => { tell(ceiling); });
        const observer = new ResizeObserver(entries => {
            const size = entries.at(-1)?.borderBoxSize[0];
            // A probe laid out at nothing is not laid out at all: taken out of the document, as a host's own
            // renderer does on navigation before the grid's dispose reaches it, or under display: none. The
            // browser's ceiling has not moved, so nothing is told; read as a ceiling it would leave no room for
            // a single row, and the grid would refuse its own Viewport (ADR-0053).
            if (size === undefined || size.blockSize === 0 || size.blockSize === ceiling) return;
            ceiling = size.blockSize;
            told();
        });
        observer.observe(probe);
        return () => { observer.disconnect(); };
    },
    observeDevicePixel(element: HTMLElement, tell: (devicePixelRatio: number) => void): () => void {
        const view = windowOf(element, 'it has no Device Pixel');
        let query: MediaQueryList | undefined;
        let told = -1;
        const arm = (): void => {
            query?.removeEventListener('change', arm);
            const ratio = view.devicePixelRatio;
            query = view.matchMedia(`(resolution: ${ratio}dppx)`);
            query.addEventListener('change', arm);
            if (ratio === told) return;
            told = ratio;
            tell(ratio);
        };
        arm();
        return () => { query?.removeEventListener('change', arm); };
    },
    clock: systemClock,
    observeVisualViewport(element: HTMLElement, tell: (rect: VisualRect) => void): () => void {
        const view = windowOf(element, 'it has no visual viewport');
        const visual = view.visualViewport;
        if (visual === null) {
            tell({ left: 0, top: 0, width: view.innerWidth, height: view.innerHeight });
            return () => undefined;
        }
        const told = (): void => { tell({ left: visual.offsetLeft, top: visual.offsetTop, width: visual.width, height: visual.height }); };
        visual.addEventListener('resize', told);
        visual.addEventListener('scroll', told);
        told();
        return () => {
            visual.removeEventListener('resize', told);
            visual.removeEventListener('scroll', told);
        };
    },
    pointsFinely(element: HTMLElement): boolean | undefined {
        const view = element.ownerDocument.defaultView;
        if (view === null || typeof view.matchMedia !== 'function') return undefined;
        return view.matchMedia('(any-pointer: fine) and (any-hover: hover)').matches;
    },
    readClipboard(element: HTMLElement): Promise<{ readonly text: string; readonly html: string } | undefined> {
        const view = windowOf(element, 'it has no clipboard');
        const clipboard = view.navigator.clipboard as Clipboard | undefined;
        if (clipboard === undefined) return Promise.resolve(undefined);
        // oxlint-disable-next-line ex-grid/no-catch -- ADR-0700 section 5: a read the browser refuses is a paste refused as unreadable, which the caller says
        return clipboard.read().then(async items => ({ text: await clipboardFlavour(items, 'text/plain'), html: await clipboardFlavour(items, 'text/html') }), (error: unknown) => {
            if (isA(error, 'DOMException') && (error.name === 'NotAllowedError' || error.name === 'SecurityError')) return undefined;
            throw error;
        });
    },
    writeClipboard(element: HTMLElement, flavours: Promise<CopyFlavours | undefined>): Promise<boolean> {
        const view = windowOf(element, 'it has no clipboard');
        const flavour = (type: string, pick: (copy: CopyFlavours) => string): Promise<Blob> => flavours.then(copy => {
            // Nothing to write rejects the item, and with it the whole write: never a part of the copy.
            if (copy === undefined) throw new Error('The copy was refused.');
            return new view.Blob([pick(copy)], { type });
        });
        const item = new view.ClipboardItem({
            'text/plain': flavour('text/plain', copy => copy.text),
            'text/html': flavour('text/html', copy => copy.html),
        });
        // A copy refused while it was gathered wrote nothing, which the grid has already said; any other
        // rejection is the browser's, and is the caller's to say.
        // oxlint-disable-next-line ex-grid/no-catch -- a copy refused while it was gathered answers false; anything else is rethrown
        return view.navigator.clipboard.write([item]).then(() => true, async (error: unknown) => {
            if (await flavours === undefined) return false;
            throw error;
        });
    },
    observeClipboard(element: HTMLElement, tell: (change: object) => void): (() => void) | undefined {
        const view = windowOf(element, 'it has no clipboard');
        // A browser before Chrome 143 has no clipboardchange, and an insecure context no clipboard at all.
        const clipboard = view.navigator.clipboard as Clipboard | undefined;
        if (typeof Reflect.get(view, 'ClipboardChangeEvent') !== 'function' || typeof clipboard?.addEventListener !== 'function') {
            return undefined;
        }
        const heard = (change: Event): void => { tell(change); };
        clipboard.addEventListener('clipboardchange', heard);
        return () => { clipboard.removeEventListener('clipboardchange', heard); };
    },
    readFont(element: HTMLElement, key: FontKey): FontReading {
        const doc = element.ownerDocument;
        // One hidden container out of view and out of every grid's layout, a column of boxes per weight, each box laid
        // out at its own width: the glyph alone, then ten of it, so nothing is shaped across glyphs (ADR-0630).
        // Nothing the page sets reaches it: `all: initial`, then the cell's font properties.
        const host = doc.createElement('div');
        host.setAttribute('aria-hidden', 'true');
        host.setAttribute('data-ex-font-reading', '');
        host.style.cssText = 'all: initial; position: fixed; left: 0; top: 0; visibility: hidden; pointer-events: none; contain: layout style;';
        const weights = [...measuredWeights.regular, measuredWeights.bold];
        const columns = weights.map(weight => {
            const column = doc.createElement('div');
            column.style.cssText = 'all: initial; display: flex; flex-direction: column; align-items: flex-start; white-space: pre; '
                + 'font-variant-numeric: tabular-nums; font-kerning: normal; letter-spacing: normal; word-spacing: normal; line-height: normal;';
            column.style.fontFamily = key.family;
            // A list the browser does not read is dropped without a word, and the reading would be another face's.
            if (column.style.fontFamily === '') {
                throw new RangeError(`The browser reads no font-family list in ${JSON.stringify(key.family)} (ADR-0630).`);
            }
            column.style.fontSize = `${String(key.sizePx)}px`;
            column.style.fontWeight = String(weight);
            const boxes = measuredGlyphs.flatMap(glyph => [glyph, glyph.repeat(runLength)]).map(text => {
                const box = doc.createElement('div');
                box.textContent = text;
                return box;
            });
            column.append(...boxes);
            host.append(column);
            return { weight, boxes };
        });
        doc.documentElement.append(host);
        try {
            // One layout, read in one pass.
            return Object.freeze({
                weights: columns.map(({ weight, boxes }): WeightReading => {
                    const widths = boxes.map(box => box.getBoundingClientRect().width);
                    return Object.freeze({
                        weight,
                        alone: Object.freeze(widths.filter((_, i) => i % 2 === 0)),
                        run: Object.freeze(widths.filter((_, i) => i % 2 === 1)),
                    });
                }),
            });
        } finally {
            host.remove();
        }
    },
    fontSettled(element: HTMLElement, key: FontKey): boolean {
        const doc = element.ownerDocument;
        if (!('fonts' in doc)) throw new Error('This document has no FontFaceSet (document.fonts), so a grid given a font could not tell whether its faces loaded (ADR-0630).');
        const fonts = doc.fonts;
        return [...measuredWeights.regular, measuredWeights.bold].every(weight => fonts.check(`${String(weight)} ${String(key.sizePx)}px ${key.family}`));
    },
    observeFontLoading(element: HTMLElement, tell: (report: FontLoadReport) => void): () => void {
        const doc = element.ownerDocument;
        // Every browser the grid supports has one; a document without it could never tell the grid a face loaded.
        if (!('fonts' in doc)) throw new Error('This document has no FontFaceSet (document.fonts), so a grid given a font could not hear its faces load (ADR-0630).');
        const fonts = doc.fonts;
        const heard = (outcome: 'loaded' | 'failed') => (event: FontFaceSetLoadEvent): void => {
            tell(Object.freeze({
                outcome,
                families: Object.freeze(event.fontfaces.flatMap(face => familyNames(face.family))),
                cause: event,
            }));
        };
        const loaded = heard('loaded');
        const failed = heard('failed');
        fonts.addEventListener('loadingdone', loaded);
        fonts.addEventListener('loadingerror', failed);
        return () => {
            fonts.removeEventListener('loadingdone', loaded);
            fonts.removeEventListener('loadingerror', failed);
        };
    },
    nextFrame(element: HTMLElement, callback: () => void): () => void {
        const view = windowOf(element, 'nothing paints it');
        const frame = view.requestAnimationFrame(callback);
        return () => { view.cancelAnimationFrame(frame); };
    },
    afterLayout(element: HTMLElement, callback: () => void): () => void {
        // A frame lays out what was written after its animation frame callbacks, then delivers its resize
        // observations, which hand their reports on through a timer of no delay (toldAfterTheObservation). So from the
        // animation frame callbacks of the frame after the next, a timer of no delay runs after any such report: the
        // browser runs timers of equal delay in the order they were set. An order, never a wait on time.
        let cancel = browserReports.nextFrame(element, () => {
            cancel = browserReports.nextFrame(element, () => {
                const timer = setTimeout(callback, 0);
                cancel = () => { clearTimeout(timer); };
            });
        });
        return () => { cancel(); };
    },
    metaIsPrimary(): boolean {
        // `userAgentData` is Chromium's; the others still answer `platform`.
        const { userAgentData } = navigator as Navigator & { readonly userAgentData?: { readonly platform: string } };
        return /mac|iphone|ipad|ipod/i.test(userAgentData === undefined ? navigator.platform : userAgentData.platform);
    },
});
