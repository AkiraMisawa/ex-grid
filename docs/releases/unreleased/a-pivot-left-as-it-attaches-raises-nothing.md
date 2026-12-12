Product: ExPivot
Kind: Fixed
ADR: 0451

On Blazor Server on .NET 11, leaving a page while its ExPivot was still attaching could fail the browser's pivot with an uncaught
error: the component refused the pivot's first question before the browser's pivot had heard that it was stopped, and
the pivot took the refusal for its source failing. A question asked of a disposed ExPivot is now refused only once the
browser's pivot has been told to stop, and a question still out is cancelled through your source's token only then.
