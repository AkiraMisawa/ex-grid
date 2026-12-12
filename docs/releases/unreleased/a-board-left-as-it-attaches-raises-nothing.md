Product: ExBoard
Kind: Fixed
ADR: 0451

On Blazor Server on .NET 11, leaving a page while its ExBoard over `Sources` was still attaching could raise
`There was an exception invoking 'Shape'` in the browser as an uncaught error: the component refused the browser's
question before the Board in the browser had heard that it was stopped, and that Board took the refusal for its sources
failing. A
question asked of a disposed ExBoard is now refused only once the browser's Board has been told to stop, and a question
still out is cancelled through your source's token only then, so leaving the page says nothing, however the messages
cross.
