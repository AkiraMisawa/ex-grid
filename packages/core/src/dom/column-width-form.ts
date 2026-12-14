// The Column width form (ADR-0581): what a column's menu opens for a width typed rather than dragged, in the grid's
// popover frame as the grid's own contents. It is a field, OK and Cancel: OK, or Enter in the field, hands the
// typed width to the grid, which reports it as a grip's drag would; a width that is not a whole number inside the
// column's bounds is refused where it was typed, and nothing is reported. Escape, Cancel and a press elsewhere
// close it as every popover closes. The words are the Chrome's, resolved by id.

import { columnWidthLabelIds } from '../chrome/column-width-words';

/** What the form needs of the grid. */
export interface ColumnWidthFormOptions {
    /** A name unique to this opening, for the field's label and message. */
    readonly id: string;
    /** The width the column declares now, which the field opens holding. */
    readonly widthPx: number;
    /** The least and the greatest width the column takes (ADR-0016). */
    readonly minPx: number;
    readonly maxPx: number;
    /** The words for an id. */
    readonly words: (id: string) => string;
    /** A width accepted. */
    readonly apply: (widthPx: number) => void;
    /** Cancel pressed. */
    readonly cancel: () => void;
    /** A width refused, in the words the form shows. */
    readonly refused: (words: string) => void;
}

/** The form's element and its field. */
export class ColumnWidthForm {
    readonly element: HTMLFormElement;
    readonly field: HTMLInputElement;
    readonly #message: HTMLElement;
    readonly #options: ColumnWidthFormOptions;

    constructor(doc: Document, options: ColumnWidthFormOptions) {
        this.#options = options;
        const { id, widthPx, minPx, maxPx, words } = options;
        this.element = doc.createElement('form');
        this.element.className = 'ex-width-form';
        this.element.noValidate = true;
        const label = doc.createElement('label');
        label.className = 'ex-width-form-label';
        label.htmlFor = `${id}-field`;
        label.textContent = words(columnWidthLabelIds.field);
        this.field = doc.createElement('input');
        this.field.className = 'ex-width-form-field';
        this.field.id = `${id}-field`;
        this.field.type = 'number';
        this.field.inputMode = 'numeric';
        this.field.step = '1';
        this.field.min = String(Math.ceil(minPx));
        this.field.max = String(Math.floor(maxPx));
        this.field.value = String(Math.round(widthPx));
        this.field.autocomplete = 'off';
        this.#message = doc.createElement('p');
        this.#message.className = 'ex-width-form-message';
        this.#message.id = `${id}-message`;
        this.#message.hidden = true;
        const actions = doc.createElement('div');
        actions.className = 'ex-width-form-actions';
        const ok = doc.createElement('button');
        ok.type = 'submit';
        ok.className = 'ex-width-form-apply';
        ok.textContent = words(columnWidthLabelIds.apply);
        const cancel = doc.createElement('button');
        cancel.type = 'button';
        cancel.className = 'ex-width-form-cancel';
        cancel.textContent = words(columnWidthLabelIds.cancel);
        cancel.addEventListener('click', () => { options.cancel(); });
        actions.append(ok, cancel);
        this.element.append(label, this.field, this.#message, actions);
        this.element.addEventListener('submit', this.#onSubmit);
    }

    readonly #onSubmit = (event: SubmitEvent): void => {
        event.preventDefault();
        const { minPx, maxPx, words } = this.#options;
        const typed = this.field.value.trim();
        const widthPx = typed === '' ? Number.NaN : Number(typed);
        const least = Math.ceil(minPx);
        const most = Math.floor(maxPx);
        if (!Number.isInteger(widthPx) || widthPx < least || widthPx > most) {
            // Refused where it was typed, never moved into range: the width would not be the one asked for.
            const said = words(columnWidthLabelIds.outOfRange).replaceAll('{min}', String(least)).replaceAll('{max}', String(most));
            this.#message.textContent = said;
            this.#message.hidden = false;
            this.field.setAttribute('aria-invalid', 'true');
            this.field.setAttribute('aria-describedby', this.#message.id);
            this.field.select();
            this.#options.refused(said);
            return;
        }
        this.#options.apply(widthPx);
    };
}
