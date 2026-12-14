Product: ExGrid
Kind: Fixed
Docs: exgrid/selection#status-bar-figures
ADR: 0130

The Selection Summary's figures and ExPivot's totals are now computed by one definition of the eleven Aggregations in
the Script Cores too, as they already were in .NET: `@ex-grid/data` holds it, exported as `AggregateAccumulator`,
`readAggregate` and the parts they read, and both `@ex-grid/core` and `@ex-grid/pivot-engine` answer through it. No
figure changes. The Known limitation of 0.2.0 to 0.4.0 that said each computed them in its own code (DA-18) is gone.
