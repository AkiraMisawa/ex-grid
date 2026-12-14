/** The ids of the words of the Column width form a column's menu opens (ADR-0581), resolved through the grid's
 * `commandLabel`, as the menus' words are. */
export const columnWidthLabelIds = Object.freeze({
    /** The form's name, the column's header at `{column}`. */
    title: 'column-width-title',
    /** The field's label. */
    field: 'column-width-field',
    /** The button that applies the width. */
    apply: 'column-width-apply',
    /** The button that closes the form and changes nothing. */
    cancel: 'column-width-cancel',
    /** What the form says of a width it refuses, the column's least and greatest at `{min}` and `{max}`. */
    outOfRange: 'column-width-out-of-range',
} as const);

/** The built-in English for those ids. */
export const columnWidthWords: readonly (readonly [string, string])[] = Object.freeze([
    [columnWidthLabelIds.title, 'Column width, {column}'],
    [columnWidthLabelIds.field, 'Width in pixels'],
    [columnWidthLabelIds.apply, 'OK'],
    [columnWidthLabelIds.cancel, 'Cancel'],
    [columnWidthLabelIds.outOfRange, 'Enter a whole number from {min} to {max}.'],
]);
