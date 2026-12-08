Product: ExSheet
Kind: Behaviour
Docs: exsheet/formulas#the-engine-on-its-own
ADR: 0511

A Sheet does not read a culture's conventions of your own yet. A culture made with `HeldCultures.With`, or a locale made
with `localeWith`, is refused by name: by the `ExSheet` component and `ExSheet.Engine` with a `NotSupportedException`, and
by `@ex-grid/sheet-engine` with a `RangeError`. Pass a Sheet the plain culture.
