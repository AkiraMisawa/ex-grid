// The Measured Fonts of one document (ADR-0630 section 2): measured once per Font Key, shared by every grid of the
// document that resolves to it, and measured again once per report of a face that loaded, however many grids ask.

import { fontKeyText, MeasuredFont, type FontKey, type FontReading } from '../columns/measured-font';

interface Entry {
    font: MeasuredFont;
    /** The reports this font was measured again for, so the second grid to hear one does not measure again. */
    readonly reports: WeakSet<object>;
}

const ledgers = new WeakMap<Document, FontLedger>();

/** One document's Measured Fonts, by Font Key. */
export class FontLedger {
    readonly #fonts = new Map<string, Entry>();

    private constructor() { /* one per document: FontLedger.of */ }

    /** The ledger of `doc`, made the first time it is asked for. */
    static of(doc: Document): FontLedger {
        let ledger = ledgers.get(doc);
        if (ledger === undefined) {
            ledger = new FontLedger();
            ledgers.set(doc, ledger);
        }
        return ledger;
    }

    /** The Measured Font of `key`, read by `read` only when the document has none for it yet. */
    measured(key: FontKey, read: () => FontReading): MeasuredFont {
        const text = fontKeyText(key);
        const held = this.#fonts.get(text);
        if (held !== undefined) return held.font;
        const font = MeasuredFont.of(key, read());
        this.#fonts.set(text, { font, reports: new WeakSet() });
        return font;
    }

    /**
     * The Measured Font of `key` after `report`, the browser's word that a face of its family loaded: read again by
     * `read` the first time any grid asks for that report, and the font held before where the widths did not move, so
     * a grid resolving the same font again changes nothing.
     */
    measuredAfter(key: FontKey, report: object, read: () => FontReading): MeasuredFont {
        const text = fontKeyText(key);
        const held = this.#fonts.get(text);
        if (held === undefined) return this.measured(key, read);
        if (held.reports.has(report)) return held.font;
        held.reports.add(report);
        const again = MeasuredFont.of(key, read());
        if (!again.equals(held.font)) held.font = again;
        return held.font;
    }
}
