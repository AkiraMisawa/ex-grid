# JavaScript is allowlisted, not merely "minimised"

> **Superseded 2026-10-30**, by [ADR-0370](./0370-the-whole-family-moves-to-typescript-and-blazor-only-adapts-it.md)
> section 6, step 3, as that step foretold. This ADR governed JavaScript written beside a Blazor core. Pull request
> #501 removed the last such core: every script the packages ship is now a Script Core, bundled from `src/npm/`, and
> the C# beside it is a Framework Adapter. An allowlist of a JavaScript core's uses of JavaScript means nothing, so the
> list below is history, kept for the reasons it records.
>
> **What it protected still holds, for every Script Core,** as [ADR-0350](./0350-exgrids-core-moves-to-typescript-and-react-and-blazor-both-take-it.md)
> section 6 has it: no layout is read on the path to a paint (P4), nothing per cell is bound to a listener, every
> listener is scoped to its instance's root or Input Root ([ADR-0018](./0018-multiple-instances-must-be-independent.md)),
> and the grid is told when the browser knows something has changed or settled, never measuring it. "What deliberately
> stays out of JavaScript" below now reads as what stays out of the Script Core's paint path: text is not measured for
> overflow, and a popover's place is not measured from its anchor. The entries' own decisions are not undone with the
> list: each is the ADR it names (ADR-0010, ADR-0053, ADR-0080, ADR-0090, ADR-0122, ADR-0210, ADR-0240, ADR-0255,
> ADR-0282, ADR-0360), and the four touch additions keep the boundaries ADR-0260 to ADR-0263 set, none of which permits
> grid-cell measurement, target discovery at replay or a command decided in the browser that C# or the core did not
> decide. A Framework Adapter's browser half is TypeScript in `src/npm/`, bundled with its Script Core and held to the
> same rules ([ADR-0350](./0350-exgrids-core-moves-to-typescript-and-react-and-blazor-both-take-it.md) section 3); no
> package ships a script outside such a bundle.
>
> The tenth entry, ADR-0210's commit for held text, was the one whose reason did not go with the Blazor core: the
> Script Core also types held input into a field at its turn (ADR-0380 section 3), and that text gets no `change`
> from the browser either. It is carried to the Script Core in the same change (ADR-0210, "Over the Script Core").

JavaScript is used **only** where Blazor genuinely cannot do the job, or where a measurement
shows the Blazor-side approach is too slow. "Keep JS to a minimum" is too vague to enforce,
so the rule is stronger: **there is a list, and anything not on it needs a new ADR.**

*(2026-10-19, responsive/touch Q13 and Q23–Q26,
[ADR-0045](./0045-exgrid-is-a-desktop-grid.md): four individually justified uses were accepted.
Their formal records are [ADR-0260](./0260-touch-input-reports-browser-facts-and-keeps-command-meaning-in-csharp.md),
[ADR-0261](./0261-touch-editing-prepares-the-keyboard-during-user-activation.md),
[ADR-0262](./0262-external-frames-follow-visual-viewport-notifications.md) and
[ADR-0263](./0263-pivot-touch-drag-resolves-only-registered-live-targets.md).
The four touch uses extend the fifteen uses merged from main to nineteen; ADR-0360 made twenty on 2026-10-24. The four additions are approved for
implementation, not claimed as shipped or verified. Product command meanings remain in C#;
the new entries do not permit grid-cell measurement or rediscovering targets at replay time.)*

## The allowlist

Every entry names the reason it cannot be done from Blazor.

| Interop | Why Blazor cannot do it |
|---|---|
| **Capture-phase `keydown` on the grid root** (with the release of Tab on that same root — see below; it was a `blur()` until 2026-10-01) | Blazor's `@onkeydown` only sees the bubble phase, by which point the cell editor has already moved the caret. Capture is the whole point ([ADR-0010](./0010-chrome-seams-column-menu-editor-loading.md)), and the listener must be scoped to the instance root, not `document` ([ADR-0018](./0018-multiple-instances-must-be-independent.md)). *(Since 2026-09-25 it also holds the keys that follow a mode-changing key until C# has answered, and replays them in order — ADR-0010. When a taken key is forwarded is the same decision as whether it is: it cannot wait for a round trip.)* *(Since 2026-10-16, tickets 200 and 201: the keys typed after an Enter in the grid's own Name Box are held until the core has answered the submission (`NameBoxAnsweredAsync`, asked from the task after the Enter's); and a press on the Cell Editor made while keys are held keeps its place among them — the editor's own at its turn if the edit stands, otherwise a press over the cell the editor stood on, which the core wrote on the editor (`data-ex-cell`). The same entry, not a new one; nothing is measured.)* *(Also 2026-10-16, ticket 202, decided with the user: a press into the Formula Bar held among the keys keeps the text it was made on and the caret it placed, read at its release; at its turn, where the bar holds that text, the caret goes back where it was pressed, as the user's move. The same entry; nothing is measured.)* *(Also 2026-10-16, the Settled Mark of [ADR-0220](./0220-a-test-reads-once-the-grid-says-it-has-settled-and-a-red-is-never-settled-by-a-re-run.md), decided with the user: the listeners of this entry, of the clipboard's and of the composition's write `data-ex-settled` on the root from what the gate already knows, and number each input they send to the core; one `MutationObserver` on two attributes the core's render writes on the root — `data-ex-answered`, the last input answered, and `data-ex-owing`, a render waiting on the core's own timer — tells the gate when those change, as the reveal's and the follow's observers do theirs. No listener is added, and nothing is measured. The answer to an interop call is not enough on its own: Blazor Server holds back a render while ten batches are unacknowledged and sends the answer at once, so the answer can arrive ahead of its render; a number the render carries cannot. A JavaScript-only mark and a round trip per burst were rejected for those reasons.)* |
| **Reading and setting `scrollTop` / `scrollLeft`** | Blazor's scroll event args carry no scroll offset, and there is no way to set it from C#. Virtualisation needs both directions ([ADR-0001](./0001-consumer-pushes-the-window-grid-does-not-fetch.md), [ADR-0012](./0012-anchor-focus-and-keyboard-navigation.md) — Focus must stay visible). *(Since 2026-09-29, decided with the user: a reveal's write is held until the render that paints its slice has landed. On Blazor Server the write and the render's batch are separate messages, and a frame painted between them showed the new offset over the old rows (ADR-0012, "a reveal paints where it is going"). The render marks the root with a reveal number (`data-ex-reveal`), and the write waits for that number. It waits through a `MutationObserver` on that one attribute of the grid's own root, which runs only while a write is held, reads no layout, and gives up after 2 s. It is part of setting the offset, not a new entry.)* *(Since 2026-10-08, decided with the user: a reveal's write is followed by a repaint. In the next two animation frames the offset moves one pixel and back, because under Citrix with hardware acceleration off the rows a reveal painted stayed unpainted on screen until the offset moved again (ADR-0012, "a reveal is repainted"). It reads the offset to see that the user has not scrolled meanwhile. If the user has, it stops, and it dispatches a `scroll` event on the grid's own scroller so the core reads the offset again. It is part of setting the offset, not a new entry.)* *(2026-10-09: the same PC turned out to show the site through a remote browser isolation mirror, so which layer needed the repaint is open. ADR-0012, "the white Viewport was seen through a remote browser isolation mirror".)* |
| **Clipboard: `copy` / `paste` events and the async Clipboard API** | Writing two MIME types in one operation, and resolving a `ClipboardItem` from a promise, have no C# equivalent ([ADR-0005](./0005-copy-refuses-rather-than-truncates.md), [ADR-0017](./0017-target-chromium-browsers-only.md)). *(Since 2026-09-25 a paste crosses as JS stream references rather than two strings in one call, so a Blazor Server hub's message limit cannot end the circuit — ADR-0005.)* *(Since 2026-09-29 the capture-phase keydown, when a key lands on the root, drops the document's text selection. Chrome sends `copy` and `paste` to whatever holds that selection, and an edit's end left a collapsed caret that a later click moved to page text outside the grid, so Ctrl+C and Ctrl+V stopped reaching the grid. It is the same two entries, not a new one.)* *(Since 2026-10-07, [ADR-0170](./0170-a-copy-outlines-its-range-with-dashes-while-the-clipboard-still-holds-it.md): a `clipboardchange` listener on `navigator.clipboard`, one per instance, tells the grid that the clipboard changed by a write other than its own copy, so the Copied Range can go. It is the asynchronous Clipboard API's own event, which Blazor cannot hear; it reads no layout, runs never per render, and crosses to .NET only while there is an outline to drop. The same entry, not a new one.)* |
| **A `ResizeObserver` reporting the Scrollbar Gutter** | Added while wiring the keyboard; the paragraph below is the argument. |
| **A `ResizeObserver` reporting the Layout Ceiling** | Added 2026-09-27 ([ADR-0053](./0053-the-scroll-height-is-compressed-above-the-browsers-layout-ceiling.md)). The tallest element the browser will lay out depends on the display scale and the page zoom, and `devicePixelRatio` does not reliably say which (emulation moves one without the other). A hidden element declared 2²⁵ px tall is observed; the size reported is the ceiling. It fires at attach and when the scale or zoom changes, never per render. Blazor has no resize observation at all. |
| **A `mousemove` listener reporting the pointer — when it moves onto another row, and when it comes to rest** | Added when two decisions needed it at once; the section after the gutter's is the argument. Blazor's `@onmousemove` has no client-side predicate: every event crosses to .NET, and on Blazor Server every crossing is a wire round trip. *(Widened 2026-10-18, [ADR-0240](./0240-input-to-one-product-instance-is-taken-in-one-order.md), as built: while a drag's press, or the input held before it, is still unanswered and the primary button is down, the same listener holds the drag's move in its place among the held inputs, kept from Blazor, and keeps only the last one; at its turn it is handed on, on the element it was made on, after the render that answered the press has attached the drag's handlers. On Blazor Server a drag faster than a round trip moved nothing before, because those handlers did not exist yet. It reads the button state and the Settled Stamp; no layout is read, nothing is measured, no timer is set, and fewer moves cross to .NET, not more. The same entry, not a new one.)* |
| **The Keyboard Field's composition and focus, on the grid root** | Added 2026-10-02 ([ADR-0080](./0080-a-keyboard-field-holds-the-keyboard-so-an-ime-can-start-on-a-selected-cell.md)). An IME starts only in an element that is editable, and no Blazor API gives the root, a `div`, an input context. So on a grid that edits a text field of the grid's own holds the keyboard. Its composition's end has to take its place among the held keys and presses, which exist only in the browser (the first entry's hold), so `compositionstart` and `compositionend` on the root are heard there, always on. The root's own `focus` is passed on to the field at once: Blazor's `@onfocus` and `FocusAsync` land a round trip later on a circuit, and a key typed in between was read as a descendant's (ADR-0033's scroller, 2026-09-26). *(Since 2026-10-21 the scroller's `focus`, a press on the rows' default, is passed on the same way, by the same capture-phase listener: until the core's hand-on landed, an IME had nowhere to compose, and a composition begun and ended on a cell just pressed was lost (ADR-0080's note of that day). The same entry, not a new one.)* The root's `focusout` empties the field as it is left, and ends the release of Tab when DOM focus leaves the grid (ADR-0012). No layout is read. *(`keyup` added 2026-10-12 ([ADR-0080](./0080-a-keyboard-field-holds-the-keyboard-so-an-ime-can-start-on-a-selected-cell.md)), decided with the user: the root's `keyup` says that a key the IME took in the field has been told whole. The editor's request for the keyboard waits for it, so that it is granted in order with the IME's events, where the task after a composition's end missed a start the browser told a moment later. A key the IME took is told from its keydown, which the first entry already leaves to the IME, to the next keyup heard on the root, or until the keyboard leaves the root, which the root's `focusout` tells: Alt+Tab mid-composition sends its keyup to the other window. Nothing is measured, and no timer is set.)* *(Widened 2026-10-13, decided with the user: the same `keyup` listener hears the Alt key's release where the Consumer declares the Alt key alone (ADR-0050 item 14, ADR-0100's KeyTips). While the first entry's hold holds keys, the release is kept from the Consumer and held in its place, and handed on, in its turn, as the keyup it was; a chord's release is kept from the Consumer. No listener is added, and the count MEM-4 reads is unchanged. Nothing is measured.)* |
| **A `matchMedia` listener reporting the Device Pixel** | Added 2026-10-02 ([ADR-0090](./0090-the-grid-is-told-its-device-pixel-and-puts-column-edges-on-it.md)). A line drawn in Device Pixels, and a column edge put on one, need the size of a Device Pixel at every resolution, and the stylesheet's `resolution` steps know it only at the steps. The listener watches `(resolution: <current>dppx)`, reports `devicePixelRatio` at attach and when that query stops matching (a zoom, or a window moved to a display of another scale), and arms itself on the new value. It is told, never read on the path to a paint, and fires never per render. Blazor has no media query listener and no `devicePixelRatio`. |
| **The browser's time zone, reported once at attach** | Added 2026-10-03 ([ADR-0122](./0122-the-browser-tells-the-grid-its-time-zone.md)). `TODAY()` is the day on the user's device (ADR-0121), and on Blazor Server .NET runs on the server, where `TimeZoneInfo.Local` is the server's zone. The module reads `Intl.DateTimeFormat().resolvedOptions().timeZone` once at attach, only when the Consumer has asked through `OnBrowserTimeZone`, and the grid passes the IANA name on. No layout is read, and nothing runs per render. Browsers raise no event when the zone changes, so it is not reported again. Blazor has no way to read it. |
| **Committing a text field changed by held typing when it is left** | Added 2026-10-14, decided with the user ([ADR-0210](./0210-held-text-commits-when-its-field-is-left.md)). A script-written value does not become a native edit. The core temporarily hears blur on the field it actually changed and supplies its missing change notification; a change listener on that same field removes the supplement when a normal commit comes first. *(Since 2026-10-17, ADR-0210's widening: a keydown listener on that same field supplies it for an Enter typed there once the hold is over, which the browser does not commit either.)* At most one field per instance, removed on commit, replacement or disposal. No document listener, layout read, timer or observer. Blazor cannot mark the script-written value as a native edit or reach a design system's private input. |
| **Capture-phase `click`, `dblclick` and `contextmenu` on the grid root** | Added 2026-10-18 ([ADR-0240](./0240-input-to-one-product-instance-is-taken-in-one-order.md) section 2). A click on one of the grid's own controls — a heading, a ▾ opener, a menu item, a completion candidate, the pager, a commit button — reaches the core as a Blazor event, which carries no place in the Input Order. The listener numbers a click on a control that claims it (`data-ex-claims`, written by the core's render) as it goes on to Blazor, and tells the core the number first (`InputTakenAt`), as a press on the rows has been told since 2026-10-02; the handler claims that number and runs in its turn. While the first entry's hold holds input, the click is held with its default and replayed in its place. A number no handler claims is void at the next telling, or at a claim of another kind. It reads one attribute; nothing is measured and no timer is set. Blazor's `@onclick` is heard after the event has gone to .NET and cannot be held. |
| **Capture-phase `submit` and `focus` on the window, filtered to the grid's own root** | *Decided with the user 2026-10-18, under [ADR-0240](./0240-input-to-one-product-instance-is-taken-in-one-order.md) section 2.* A popover's form submission (the filter's, Find's) and a focus sentinel's wrap are answered by Blazor handlers, and Blazor hears `submit` and `focus` on the document in the capture phase, before any listener on the root: told from the root, the number reached the core after the handler had run, and the order stalled until the next telling (seen as a filter submitted empty, then Escape, waiting for good). Only the window's capture phase precedes Blazor's. Each instance acts only on an event whose target its own root contains, so no other grid on the page reacts ([ADR-0018](./0018-multiple-instances-must-be-independent.md)); both are removed on dispose. Nothing is measured and no timer is set. |
| **ExChart: a `mousemove` listener on a chart's plot reporting the position under the pointer when it moves onto another, and when it leaves** | Added 2026-10-19 ([ADR-0255](./0255-two-javascript-entries-the-charts-pointer-and-the-3d-surface.md)), the seventh entry's shape on a chart. The positions' pixel bounds are computed in C# and handed over with each drawing and its version; a report against an earlier version is dropped. Nothing is measured. Blazor's `@onmousemove` crosses to .NET on every event. |
| **ExChart: the 3D surface projected and drawn in the browser while it is turned** | Added 2026-10-19 ([ADR-0255](./0255-two-javascript-entries-the-charts-pointer-and-the-3d-surface.md)). Turning follows the pointer at the frame rate, which a round trip per frame cannot. .NET decides the mesh, its colour scale and its ticks; the module projects, orders the faces and draws inside its own box, and reports the angles when a drag ends. |
| **ExChart: a chart's files — an SVG painted to PNG, and bytes saved under a file name** | Added 2026-10-19 ([ADR-0282](./0282-a-thirteenth-javascript-entry-paints-a-chart-to-png-and-saves-its-files.md)). A PNG is pixels with text laid out in fonts, which off the browser means a raster library or a font stack of our own; and Blazor cannot start a download. Once per click, never per render: it takes the SVG C# wrote and paints it to a PNG at the Device Pixel's scale, which it saves without the bytes coming back (amended 2026-10-20: a PNG larger than a Server circuit's message limit closed the circuit), or takes bytes and a file name and saves them through a `Blob`, or reads the chart's Visual Tokens from its computed style so a file has the theme's colours. No listener, no layout read, nothing measured. |
| **A box's first control focused where no grid stands** | Added 2026-10-24, decided with the user ([ADR-0360](./0360-a-boxs-first-control-takes-the-keyboard-from-the-grids-script-where-no-grid-stands.md)). While no ExPivot report stands, there is no grid to hand the keyboard on, and a box a Chrome names — a `display: contents` box around a MudSelect, whose input MudBlazor does not hand out — cannot take focus by its own `FocusAsync`. The module's `focusBox` finds the box's control as the grid's hand-on does (the element itself, else its first enabled text field, else its first enabled control) and focuses it, once per request, in place of that `FocusAsync`. It reads `document.activeElement` and no layout, adds no listener, sets no timer and keeps nothing. Blazor has no API that focuses an element's first control. |

| **Touch pointer lifecycle and gesture candidates, with a one-time input-capability hint** ([ADR-0260](./0260-touch-input-reports-browser-facts-and-keeps-command-meaning-in-csharp.md)) | Pointer capture, event arbitration before defaults and original gesture timing must be handled in the browser. Scoped to the owning Input Root and registered external surfaces; preserves type, target/Paint and cancellation, deduplicates compatibility events and retains native pan/pinch and assistive activation. C# decides commands and grid hit testing; no per-cell listeners or unmeasured per-move optimization. |
| **Provisional keyboard preparation during an activating touch edit gesture** ([ADR-0261](./0261-touch-editing-prepares-the-keyboard-during-user-activation.md)) | A Server response may arrive after the software keyboard's user-activation opportunity. Focus only the actual input preregistered by C#, retain immediate text for its candidate target, and leave final acceptance/refusal in the owner's Input Order. Selection alone does not prepare the keyboard; no second edit or focus theft by a late answer. |
| **Visual viewport notifications while external surfaces are open** ([ADR-0262](./0262-external-frames-follow-visual-viewport-notifications.md)) | Blazor does not expose visual viewport offsets, dimensions, scale or resize/scroll notifications. Report initially and on change; last close unsubscribes. C# places external frames; no cell/anchor measurement, polling or guessed keyboard height. |
| **Registered target lookup during active ExPivot touch drag** ([ADR-0263](./0263-pivot-touch-drag-resolves-only-registered-live-targets.md)) | Captured pointer input does not supply HTML drag target transitions for browser-laid-out Field List entries. `elementFromPoint()` resolves only that instance's registered Area/entry/removal targets during the gesture; report changes and the final target with rendering identity. C# validates the move; no grid lookup or target rediscovery at replay. |

That is the entire list. **Twenty entries: sixteen implemented and four touch additions approved for implementation** (ten until 2026-10-18, when ADR-0240 added the two above ExChart's; twelve until 2026-10-19, when ADR-0255 added ExChart's two; fourteen until ADR-0282 added its files the same day; nineteen until 2026-10-24, when ADR-0360 added a box's focus where no grid stands).

*(2026-10-18, [ADR-0240](./0240-input-to-one-product-instance-is-taken-in-one-order.md) section 4.)* The
reveal's write no longer gives up after 2 s: it ends on the render's `data-ex-reveal` or on disposal. The
same holds for every other wait the first entry's hold made on a clock (the editor's or a popover's
focus, a hand-off, a mode mark, a close): each ends on a number the Settled Stamp answers or a mark it
renders (`data-ex-focus-owed`), and held input that can no longer be carried out is refused aloud
(`KeyRefusalLabelIds.KeyboardDidNotArrive`).

*(2026-10-22, [ADR-0240](./0240-input-to-one-product-instance-is-taken-in-one-order.md)'s note on ticket 05.)*
A press held by the first entry's hold is replayed with its default gone, so DOM focus did not leave a
surface of the product's own that held it as the press was made. When it still holds it at the press's
turn, the replay puts the keyboard on the grid's keyboard field before dispatching the press, as the
default would have. It reads `document.activeElement` only; the same entry, not a new one. A press on
an element the browser may drag (`draggable="true"`) is not held at all, since holding it cancels the drag;
that reads one attribute.

*(2026-10-23, [ADR-0240](./0240-input-to-one-product-instance-is-taken-in-one-order.md)'s note on ticket 06.)*
A surface a design system draws outside the Input Root (a MudDialog, a MudPopover at the page's body)
joins the instance's handle while it is open: the listeners the eleventh entry puts on the Input Root's
surfaces are put on it, by the core's call, and taken off as it leaves or is removed. It is the same entry,
not a new one; it reads `closest` and `document.activeElement`, and no layout. Its Escape is told to the
core in the bubble phase, after the surface's own controls, so a dropdown's list keeps its own. And the
script moves DOM focus in one place more, the ninth: a frame's own waiting element takes the keyboard as
the hand-off to the frame is told (`waitForFrameAt`), granted where the grid's hand-on to a frame's control
is granted and also from the control the hand-off started on. Done from C#, a round trip later, the
keyboard would sit on the Consumer's button meanwhile, and MudBlazor's dialog, saving what held it as it
opened, would give it back there as it closed.

*(2026-10-26, [ADR-0362](./0362-a-press-let-through-for-its-drag-takes-its-place-among-the-held-inputs.md)'s
note of that day.)* A press let through for its drag behind an unanswered input is kept from the product's
handlers until its turn, with its release and the `focusin` its default makes: heard as they came, ExPivot
dismissed a field menu ahead of a click on that menu's command still held, and the order stalled. The Input
Root and the surfaces joined to it, which already hear `focus` and `focusout` in the capture phase
(ADR-0240 section 6), hear `focusin` there too, acting only between such a press and its release. It reads the event's target and no layout,
sets no timer, and is removed on dispose with the Input Root's other listeners. It is the same entry, not
a new one.

*(2026-10-11, decided with the user, [ADR-0007](./0007-edits-are-an-overlay-owned-by-the-consumer.md)'s
note on ST-2: when an untyped editor's row leaves the Window, the editor's listener answers one question,
whether its field still holds the text it opened with and is not composing, and when it does, starts the
first entry's hold until the grid has closed the editor, with the fields read-only meanwhile so that an
IME cannot write into them and a drop is refused. It reads the field's value, never layout, and
runs only then, never per render. It is the same keyboard and editor listener, not a new entry.)*

*(2026-10-11, decided with the user, [ADR-0123](./0123-shipped-scripts-and-stylesheets-are-minified-and-each-package-asks-for-the-files-it-was-built-with.md):
before the grid attaches anything, the module answers one question, the SHA-256 of its own source, so
that the grid can refuse a script that is not the one it was built with. It reads nothing from the
browser, adds no listener, and runs once per attach, never per render. It is the same module, not a new
entry. The stylesheet's check takes no script at all, and the module's versioned address is the
existing import's.)*

*(2026-10-22, recording [ADR-0204](./0204-the-page-follows-what-a-move-reveals-and-a-scripted-focus-asks-whether-the-keyboard-is-still-here.md),
decided with the user on 2026-10-11: the 0.1.0 sign-off's inspection of PF-2 found it unrecorded here.)*
When a keyboard move reveals the Focus inside the grid's own Viewport and the page around the grid does
not show it, the script asks the browser to move the *page* with `scrollIntoView({ block: 'nearest',
inline: 'nearest' })` on the revealed cell or its field, and puts back any offset that call changed on
the grid's own scroller. The refusal of `scrollIntoView()` below still holds for the grid's own reveal,
which is arithmetic over the Grid Metrics, because the browser knows nothing of a sticky header or a
pinned block. This is the second entry, reading and setting scroll offsets, applied to the page; it
reads no layout on the path to a paint, runs only when a move asked for it and the keyboard is still
this grid's, and is not a new entry.

### The fourth entry, and why it is not the text measurement this ADR refuses

A classic scrollbar is drawn **inside** the box the element declares, so the columns and rows
get about 15px less than `ViewportWidth` and `ViewportHeight` say; macOS's overlay scrollbars
take nothing. Built on the outer size, the geometry put the Focus behind the bar on Windows and
Linux and [ADR-0012](./0012-anchor-focus-and-keyboard-navigation.md)'s "the Focus must always be
visible" was broken there — invisibly, because on the machine this is developed on every
measurement is 0 ([ADR-0013](./0013-fixed-row-height.md) records the decision this replaced).

**The grid does not measure it. The browser reports it.** That distinction is the whole of why
this is admissible where `getBoundingClientRect` on a cell is not. A measurement is a
**synchronous read the grid performs**, at a moment it chose, forcing layout and paying a round
trip on the path to a paint. This is a **notification the browser delivers** when a number it
already knows changes — no read on the render path, and nothing to call at all in the ordinary
case, which is the case where the gutter never changes.

- **What is observed is the CONTENT box, not the border box.** This is not a detail: observing
  the border box never fires at all, because the outer size is what the Consumer declared and it
  does not change when a scrollbar appears. The content box is exactly what shrinks.
- **Re-measuring happens on change and on nothing else.** No polling, no read per render.
- **A Consumer that sets `scrollbar-width: thin` is followed automatically**, because the
  observation is of the outcome rather than of a platform.
- *(Refined while designing the presentation contract: the same notification is how a Viewport
  declared as `Stretch` learns its size — the observer already watches the content box, so the
  report grows a field rather than this list growing an entry
  ([ADR-0028](./0028-geometry-is-resolved-once-density-is-only-a-preset.md)). The distinction
  this section draws is unchanged: the grid is told; it never asks.)*

Rejected on the way here:

- **Assume a constant, or let the Consumer subtract one.** The decision this replaced. The same
  application ships to macOS and to Windows, so any constant is wrong for half its users.
- **`scrollbar-gutter: stable` in CSS.** Reserves the vertical strip only, and does nothing at
  all where the scrollbars are overlays — so it cannot make the platforms agree, which was the
  only reason to reach for it.
- **Measure the gutter once, at attach.** Sound-looking and wrong twice over. With
  `overflow: auto` there is no bar until the content overflows, so attach is exactly the moment
  the answer is 0; and **what a native scrollbar is worth in CSS pixels under zoom could not be
  measured** on this machine at all — macOS forces overlay scrollbars and
  `--disable-features=OverlayScrollbar` does not turn them off. Observing sidesteps the unknown
  rather than guessing at it: if the width changes under zoom the notification arrives, and if
  it does not, nothing needed to happen.
- **`tests/ExGrid.Browser/scrollbar.spec.mjs` is where the zoom answer lives.** It asserts the
  invariant that holds either way — all of the Focus inside the readable area, at every zoom
  level, after moving again — rather than a guessed number of pixels. Run on Windows it either
  passes, or it names the zoom level at which the chain breaks.

### The fifth entry: the pointer, reported when it moves onto another row and when it rests

**Why a decision was needed at all — twice, on the same day.** Two decisions, taken on two
branches, arrived asking for the same missing fact, *where the pointer is while nothing is
being dragged*, and each wrote a fifth entry of its own:

- [ADR-0034](./0034-validation-is-a-consumer-verdict-enforced-only-at-the-editor.md) decided
  that the validation popover opens after 300 ms of stillness **on hover as well as on Focus**.
  The Focus half is C#'s; the hover half needs to know where the pointer *stopped*. That
  branch wrote an entry reporting **the rest** — offsets, once, when the pointer has been still.
- The `ExGrid.MudBlazor` survey ([ADR-0030](./0030-what-a-design-system-wrapper-owns-and-what-it-may-not-touch.md))
  found `Hover` on every MudBlazor table — the pointer's row highlighted, following the
  pointer — and [ADR-0029](./0029-the-presentation-surface-is-a-short-list-of-classes-and-tokens.md)
  had declared `--ex-row-hover-background` and recorded it as unimplementable. That branch wrote
  an entry reporting **the cell, on change** — indices, computed in JavaScript from column
  edges C# pushed to it.

The two met at the merge. Neither alone was right: a rest report cannot move a band that has
to follow the pointer, and a change report that mirrors `ColumnGeometry.ColumnAt` in JavaScript
is the "must move together" pairing ADR-0027 exists to forbid, one language over. What stands
is one listener with **two reports**, both carrying nothing but the event's own offsets:

- **Rest** — the pointer has been still for the core's `PopoverDelay`, passed in at attach so
  the number lives in one place. Consumed by the error popover.
- **Row change** — the pointer has moved onto another row. Consumed by the hover band. Whether
  the row changed is decided in JavaScript from the row height C# wrote inline on the root and
  the translation it wrote on the Viewport — the Geometry Tokens of ADR-0027, read as text,
  never measured — and *that number never crosses*: the report is offsets, and C# resolves
  the cell exactly as it does for a press, in `CellUnder`, once, in one place. JavaScript
  filters; it decides nothing.

Each report is switched on by C# only while something consumes it — rows while the band is on
(`HighlightHoverRow`, or a Wrapper's cascaded default), rests while a `CellMessageOf` can be
asked — and off, the listener computes nothing for it. Leaving the instance reports *away*
once, for both. A scroll under a still pointer drops the band and the listener's memory of
the last row together, so the next movement is reported even onto the same row.

**Why the obstacle is one this project chose.** Rows and cells are `pointer-events: none` so
that the row Viewport is the target of every mouse event and the cell is **arithmetic over the
event's own offsets** rather than a measured element
([ADR-0008](./0008-selection-is-painted-by-an-overlay.md)). That keeps ~220 painted cells free
of handlers and `getBoundingClientRect` off the paint path — and its side effect is that
`:hover` never matches a row, so the CSS route to either feature is closed. Giving rows their
pointer events back would reopen `:hover` and take the arithmetic away: the offsets would
arrive relative to the cell, and `MouseEventArgs` carries nothing that says which cell.
Rejected likewise: **a Blazor handler on flagged cells only** — those cells would need
`pointer-events: auto`, a press on one would no longer reach the Viewport, and the workaround
puts a delegate into the row's parameters against
[ADR-0003](./0003-cells-are-plain-markup-by-default-not-components.md)'s memoisation; and
**dropping the hover trigger** — an error a mouse user can see but not read is the
half-measure this component's first principle exists to refuse.

**Why not C#.** Blazor can attach `@onmousemove` to the Viewport; nothing is technically
impossible about it. But ADR-0008 already refused exactly that — *the move handler is attached
only while a drag is running, because a pointer merely crossing the grid would otherwise raise
an event per frame; for a Blazor Server Consumer, a wire round trip each time* — pinned by a
test named *`The_grid_does_not_listen_for_moves_until_a_drag_begins`*. That decision is not
re-measured here; the claim this entry makes is narrower than "too slow": **Blazor offers no
way to filter the event before it crosses**. The API that does not exist is a client-side
predicate on `@onmousemove`. That is ground 1 of the two below, not ground 2.

**What each report costs, and what is still owed.** A rest costs one call per pause. A row
change costs one call per row crossed — a fast vertical sweep is perhaps twenty to thirty a
second, and each paints one overlay element per layer, the Focus band's mechanism, which
ADR-0008 measured at 2.1 ms worst case. The number that is *not* known is a Server host under
a sweep while scrolling. *(Until 2026-09-25 the repository had no Blazor Server host — the
DemoHost's "Server" page was a WebAssembly page driving a fetching source, and is now named
`/fetch`. `samples/ExGrid.DemoHost.Server` now exists
([ADR-0019](./0019-one-repository-many-packages.md)), and the measurement is an opt-in layer-3
spec, `EXGRID_MEASURE=pointer`, run against it: the calls that cross the circuit per second of
a sweep, and the lag from the pointer crossing a row to the band repainting, at an injected
round trip of 0, 50 and 150 ms — a loopback TCP proxy delays both directions, since the
browser's own network throttling is not reliably applied to a WebSocket. The numbers are
recorded in `verification/`, never as a gate.)* A `spikes/render-bench` mode for the band's own
paint is still to be added, and is still owed. Timing never gates
([definition of done](../definition-of-done.md)); if the measured cost is bad on Server, the
answer is the switch each report already has, not a return to per-frame events.

**Verified by.** Layer 2: a rest on a flagged cell asks once and opens (ED-17b); a row report
onto the row already held renders nothing, and a band move re-renders no row (RR-11). Layer 3:
a real pointer resting on a flagged cell opens its message and leaving closes it; a real mouse
moved down a column paints the band and moves it, in the hovered instance only, and the band
vanishes on leave (UX-13); reading `ex-grid.js` against this table matches exactly (PF-2).

## What deliberately stays out of JavaScript

These are the places where reaching for JS would be the easy answer, and where we do not.

- **Popovers.** Filter panels, column menus and the Context Menu
  ([ADR-0009](./0009-filter-panel-contract.md), ADR-0010,
  [ADR-0036](./0036-the-context-menu-is-the-column-menu-shape-over-a-selection.md)) need **no
  JS**: each stands under the instance root and stays inside the grid's box, bounded by a height
  the core writes inline ([ADR-0040](./0040-a-popover-stays-inside-its-grids-box.md)). The adaptive external frames
  added by ADR-0045 use [ADR-0262](./0262-external-frames-follow-visual-viewport-notifications.md)'s
  viewport notifications; C# still decides their presentation. This is a bounded exception to
  the old in-grid-only scope, not permission to measure an anchor or position every popover in JS.
  *(Corrected 2026-09-24. This entry used to give the reason as the Popover API being driven
  by the `popover` and `popovertarget` attributes. That holds only for a popover opened by a
  click on a button. The grid's popovers also open from keys and a right-click, which would
  need `showPopover()`. And the top layer would bury the popups a design system draws inside
  them.)*
- **Text measurement for overflow.** `####` could be decided by measuring rendered text.
  Instead numeric columns assume `font-variant-numeric: tabular-nums` and estimate from digit
  count ([ADR-0016](./0016-column-width-and-overflow.md)). No measurement round-trip, and it
  works before the cell is painted.
- **Focus.** `ElementReference.FocusAsync()` is enough for ordinary focus requests. The
  touch-edit activation exception is [ADR-0261](./0261-touch-editing-prepares-the-keyboard-during-user-activation.md):
  a preregistered input is prepared during the gesture, with final acceptance still in C#. *(Refined while wiring the keyboard:
  that covers **taking** focus. **Releasing** it has no Blazor API, and Escape has to release
  it — Enter and Tab never leave the selection ([ADR-0012](./0012-anchor-focus-and-keyboard-navigation.md)),
  so without an exit the keyboard is trapped in the grid. The key handle therefore has a
  `blur()` on the instance's own root, alongside the listener already attached to it. It is
  one line, it reaches nothing outside this grid, and it is listed in the table above rather
  than left as an unremarked fourth use.)* *(Replaced 2026-10-01 with ADR-0012's rewrite: Escape
  no longer blurs. It releases Tab: the listener leaves the next Tab or Shift+Tab to the browser,
  which moves focus itself, so no script moves focus out of the grid. The `blur()` is gone.)* *(Refined again when entering a cell by key was
  built, [ADR-0037](./0037-entering-a-cell-never-reaches-into-content-the-core-did-not-render.md):
  it needed **no** JavaScript, and that was a constraint on the design rather than luck. Over
  its own actions the core never moves DOM focus at all — the keyboard stays on the root and
  `aria-activedescendant` names the chosen button — and a Template's control focuses itself
  with its own `FocusAsync` when the core asks through the fragment's context. "Focus the first
  focusable thing in the cell" was the JavaScript answer and is recorded there as rejected. The
  one change to `ex-grid.js` is inside the first entry's filter: a repeated plain Space is taken
  and dropped, so a held Space engages once.)* *(Added 2026-10-01 by
  [ADR-0070](./0070-a-consumer-gives-the-keyboard-back-and-hears-escape-leave.md): the first entry
  also passes on whether a forwarded key is a repeat. That is `event.repeat`, a field of the event
  the listener already reads, and it adds no listener and reads no layout. Only the browser knows
  a repeat from a press, and the core answers a held Escape once (ADR-0012, refined the same day).
  The gate reads it too, so that a held Escape's repeats do not end the Tab its press released
  (ADR-0012, rewritten the same day; noted 2026-10-02).)* *(Three decisions about focus are now made in script,
  all in notes at the end of this ADR: the hand-back of 2026-09-27, the press that brings the
  keyboard back to an edit left standing, 2026-09-29, and the editor's own focus, taken only while
  the keyboard is still this grid's, 2026-09-30.)* *(Five since 2026-10-02, [ADR-0080](./0080-a-keyboard-field-holds-the-keyboard-so-an-ime-can-start-on-a-selected-cell.md): the root's own
  focus passed on to its Keyboard Field, and the field given up by a press during a composition, so
  that the composition ends and its text is held ahead of the press. The third is refined: the
  editor's request waits while the field composes, and until the task after a composition's end
  (ticket 120). The hand-back puts the keyboard in the field.)* *(Refined again 2026-10-12,
  [ADR-0080](./0080-a-keyboard-field-holds-the-keyboard-so-an-ime-can-start-on-a-selected-cell.md),
  decided with the user: the editor's request waits while the field composes, and while a key the IME
  took is still being told, until a keyup, or until the keyboard leaves the root. The task after a
  composition's end is gone. A request granted as the keyboard leaves is judged where the keyboard is
  going, as the third decision judges any request where DOM focus is.)* *(Six since 2026-10-02 too: the
  keyboard a grid holds, handed on to a control of its Consumer's only while it is still the grid's,
  in the last note of this ADR.)* *(Ten since 2026-10-24: the seventh is ADR-0204's, the eighth and ninth are ADR-0240's notes on
  tickets 05 and 06 above, and the tenth is the twentieth entry,
  [ADR-0360](./0360-a-boxs-first-control-takes-the-keyboard-from-the-grids-script-where-no-grid-stands.md):
  a box's first control focused where no grid stands, in place of the control's own `FocusAsync`.)* *(Eleven since 2026-10-25,
  [ADR-0362](./0362-a-press-let-through-for-its-drag-takes-its-place-among-the-held-inputs.md): a press
  let through for its drag behind an unanswered input gives the keyboard back to what it pressed at its
  turn, inside the capture-phase `mousedown` entry.)*
- **Measuring the scrollbar.** The gutter is *reported*, never read — see the fourth entry above
  for why those are different things. Nothing in the grid calls `getBoundingClientRect`,
  `clientWidth` or `offsetWidth` on the path to a paint.
- **Selection and editor geometry — and which cell the pointer is on.** Overlays are positioned
  by arithmetic over a fixed row height ([ADR-0008](./0008-selection-is-painted-by-an-overlay.md),
  [ADR-0013](./0013-fixed-row-height.md)) — no layout reads. *(The hit test is the place this was
  most tempting, and it is written down here because "just call `getBoundingClientRect` on the
  cell" is the obvious answer: the grid already knows where every row and column is, so the
  pointer's own offsets are enough. Cells are `pointer-events: none`, the row Viewport is
  therefore the event's target, and the offsets arrive measured from it. `scrollIntoView()` is
  refused for the grid's own reveal, for the mirror-image reason — it knows nothing of a sticky header or a pinned block and
  would tuck the revealed cell underneath them. The page's follow, which ADR-0204 allows, is the note
  of 2026-10-22 above. A scroll the browser makes by itself, asked for by nobody in the grid, is told
  what covers the scroller in CSS, with no script: ADR-0204's section of 2026-12-10.)* **The fifth entry does not move this line**:
  during a drag the cell still comes from C# over the event's offsets, and JS still measures
  nothing. What the fifth entry adds is a *filter* on idle movement — whether the row changed,
  read off the Geometry Tokens C# wrote — so that only a row change or a rest crosses to .NET.
  It reports the event's offsets, never an index it computed, and never positions an element.
- **Click dispatch for action columns.** Blazor event handlers on plain markup are cheap
  enough at ~40 visible rows ([ADR-0020](./0020-action-and-template-columns.md)).

## Why an allowlist rather than a guideline

A guideline ("use JS sparingly") is a matter of taste, and taste drifts. Every convenience is
locally justifiable, and a component ends up with a JS layer nobody planned. An allowlist makes
the growth **visible**: adding an entry means writing down why Blazor cannot do it, which is
exactly the argument that should be made out loud.

It also keeps the component honest about what it is. A Blazor component whose behaviour lives
in JavaScript is a JavaScript component with a C# wrapper.

## Adding to the list

Two grounds, and only two.

1. **Technically required.** Name the Blazor API that does not exist or does not carry the
   information needed. Speculation does not count — check first.
2. **Required for performance.** **Record the measurement.** A claim that "Blazor is too slow
   here" without numbers is not a reason; this project has already been wrong twice about
   performance by reasoning instead of measuring (see
   [ADR-0003](./0003-cells-are-plain-markup-by-default-not-components.md) and
   [ADR-0008](./0008-selection-is-painted-by-an-overlay.md), where the recorded predictions
   were wrong). `spikes/render-bench` exists for this.

## Consequences

- **The JS that does exist is a module with per-instance handles**, not a global. The spike's
  `window.bench` is the shape to avoid ([ADR-0018](./0018-multiple-instances-must-be-independent.md)).
- **`ExGrid.MudBlazor` and `ExGrid.Fluxor` inherit this rule.** A companion package is not an
  excuse to add script.
- **Chrome implementations must not smuggle JS in.** A `IGridChrome` implementation renders and
  calls back; if it needs script to do that, the seam is wrong (ADR-0010). *(Narrowed on
  2026-09-24 by [ADR-0039](./0039-a-popover-takes-the-keyboard-and-may-hold-popups-of-its-own.md):
  this means script a Wrapper or a Chrome **adds** — its own `.js`, its own interop calls. The
  scripts a design system's own components run for themselves, loaded by the Consumer's choice of
  that design system, are the design system's, not entries on this list.)* *(Limited exception,
  2026-10-15, decided with the user: ADR-0039 permits configuring the existing KeyInterceptorService
  on the Format Cells dialog root; the dated note below records its scope.)*
- **If the browser target ever widens, this list grows.** Popovers would need positioning code,
  and the clipboard path would need reworking (ADR-0017). That cost belongs in the decision to
  widen, not in this ADR.

*(Added 2026-09-27 by [ADR-0051](./0051-formula-entry-completion-point-mode-and-the-formula-bar.md):
the capture-phase `keydown` message now also carries the value and caret of the input it is
capturing keys for. This is the same listener and the same allowlisted use. Reading an input's own
value is not a measurement: no layout is read.)*

*(Added 2026-09-27 by ADR-0051's second round: the editor listener also reports the caret with each
input, and places the caret after the core rewrites the editor's text. It claims Shift+arrows while
pointing, and only ↑, ↓, Tab and Escape while a completion list is open. This is still the one
allowlisted keyboard/editor use. Reading or setting an input's selection reads no layout.)*

*(Added the same day: the editor listener also reports the caret on `selectionchange` inside an
editor surface, and places it when an edit opens. It is the same use, and reads no layout.)*

*(Added 2026-09-29 by ADR-0051, "F4 cycles the Reference at the caret": while an edit is open and
the Consumer has declared the Reference cycling function, the listener claims F4 and sends it with
the editor's text and selection, as every claimed key already goes, and with the listener's own
note of whether the user moved the caret in that text. It then places the selection the core
answers, as it places the caret after any rewrite. It is the same use, and reads no layout.)*

*(Added 2026-09-27, decided with the user: when the grid hands the keyboard back to its own root, a
round trip after the gesture that asked for it, the call now does so only if DOM focus is still
inside that root or on nothing (`body`). Otherwise a second grid the user has since moved to would
have its keyboard taken. The call was already a JavaScript focus call made through Blazor. The
condition reads `document.activeElement` and no layout. This is the one decision about focus made
in JavaScript, and the reason is recorded here: [ADR-0018](./0018-multiple-instances-must-be-independent.md)'s
independence cannot be kept on a circuit otherwise.)* *(No longer the only one: see the note of
2026-09-29 at the end.)* *(Widened 2026-10-12, with ADR-0050 item 16's note of that day: the
hand-back is also granted while DOM focus is still on a frame of the Consumer's own that gives the
keyboard back, which the core's call names — ExSheet's Sheet Toolbar — so the frame need not give it
up to nothing first. It is the same decision with a wider condition, still a read of
`document.activeElement` and no layout. And the keyboard handed on to a control of the Consumer's is
given in turn by the key hold while the keyboard is on its way to that control's frame, with the keys
held for it.)*

*(Added 2026-09-27, decided with the user: a capture-phase `mousedown` and `mouseup` on the
instance root. They exist so that a primary-button press on the rows keeps its place among held keys.
While keys are held, or a change of editing mode is being answered, such a press is held too and
replayed in order behind them. Without this, a click straight after Enter reaches C# before the held
Enter, and the Enter's move carries the Focus past the clicked cell: a value typed next lands a row
too low, which was measured on the Server host at 0–60 ms and on WebAssembly at 0 ms. When nothing
is held, the press passes through untouched. No layout is read.)*

*(Widened 2026-09-28, decided with the user, after the second Windows run's Server failures.)* The
same `mousedown` covers two more things *(and, since 2026-09-29, a third that does move focus: see the
last note)*. Neither adds a listener, reads layout, or moves focus from
script:

- **A press into an editable, unfocused Formula Bar is held among the keys too.** It opens an edit,
  but the core hears of it a round trip later. Keys typed in that gap — F2, ↓, a character held
  for another reason — were read as keys outside an edit, and were lost or did the wrong thing. The
  press is queued as a marker, and the keys after it wait for the core's answer to it.
  *(Found on CI, the Server host, 2026-10-01.)* The listener held only a press that opened an
  edit, not one into the bar while an edit was open in the cell — which moves the edit into the
  bar, in Caret (ED-29), and so changes the mode too. On a circuit the bar's text is also a round
  trip behind the typing in the cell: `=A1+` typed there, the bar pressed and `B1` typed at once,
  the `B1` went into the bar's older `=`, and the render of the cell's last input wrote `=A1+`
  over it. The page showed `=A1+` while the core held `=B1`, which Enter would have committed.
  Any press into an editable, unfocused bar is held now, as this entry already said.
- **A press that gives the Name Box the keyboard selects its text** *(added 2026-10-01, ADR-0051,
  ticket 78)*. The press keeps its default, so the browser gives the field the keyboard; the
  `mouseup` then selects the whole text and prevents its own default, which would put the caret
  back. If a render renames the box after the press (a commit the press made, or a render a round
  trip late on a circuit), the first key typed there selects the name again before it goes on. No
  focus is moved from script, no listener is added, and nothing reads layout.
- **A held press on the rows suppresses its default**, which would move DOM focus onto the rows.
  The rows hand focus back to the root a round trip later, and that hand-over is not held; landing
  just after the Cell Editor took focus, it pulled the keyboard off the editor and every later key
  waited for the listener's two-second fallback. A press that is not held keeps its default.

**The hand-back to the root is narrowed with it** (the note above). It no longer takes focus from
a field that stands beside the rows and has focus of its own: the Formula Bar and the Name Box,
built in or drawn by a Chrome. Before this, a row click's late hand-back took the keyboard from a
Formula Bar pressed after it. Everything else inside the root is still taken back, the Cell Editor
included, since the hand-back is also how the keyboard returns to the root after an edit
commits The band both fields are drawn in is what is checked, so a Chrome's control
inside it is covered. An edit the user ends with a key in the bar, or Enter in the Name Box, still
hands the keyboard back; one ended by a press elsewhere does not take it from a field.
*(Settled while implementing:)* the bar's focus event reaches C# at once, ahead of a row press held
before it, so the press into the bar is answered again in its turn. If the bar still holds focus
and no edit is open when its turn comes, the core opens the bar's edit then.)*

*(Added 2026-09-29 by [ADR-0057](./0057-references-are-outlined-in-colour-while-a-formula-is-edited.md),
decided with the user: the editor listener keeps the layer that colours a Formula's References honest.
On each input, and when the layer's text changes, it compares the layer's text with the field's value
and sets or clears one class, so the coloured text shows only while it is the text in the field. It
notices the layer's change through a `MutationObserver` on one attribute of the layer, as the
reveal's write waits on one attribute of the root. It also keeps the layer's `scrollLeft` equal to
the field's, which is the scroll-offset entry's API on one more element. *(Extended 2026-09-30, decided
with the user: while an edit is open it also hears `compositionend` on the root, in the capture phase,
because no `input` follows the end of an IME composition and the colours would otherwise wait for the
next key. It re-runs the same comparison, and nothing else.)* The ground is the first:
Blazor cannot know that the browser's value is ahead of the value the server rendered for. Neither
addition reads layout. They are the editor listener and the scroll offsets, not a new entry.)*

*(Extended 2026-10-01 by ADR-0057's note of that date, decided with the user, ticket 86: the layer is
coloured by the CSS Custom Highlight API.)*
- When the editor listener shows the layer, as it already decides, it also builds one `Range` per
  Reference over the layer's single text node. It adds each `Range` to the highlight its colour
  names, and clears them when the layer hides.
- The positions come from data the core renders on the layer: start, length and colour. The script
  reads no layout and hears no new event.
- **Each grid registers highlights under names of its own**, carrying its instance's id. Its
  generated stylesheet paints `::highlight()` for those names from the existing colour tokens.
  `CSS.highlights` is one registry per document, so shared names would let one grid clear another's
  colours. Names of its own keep the instances independent (ADR-0018).
- The `MutationObserver` watches two attributes of the layer, not one: its text and its colour
  stretches (`data-ex-text`, `data-ex-colours`). A change of either rebuilds the ranges.
- Under forced colours Chrome ignores `::highlight()` rules, so the layer's line opts out of forced
  colours and takes the system colours itself.
- It is still the editor listener, not a new entry.

*(Added 2026-09-29, decided with the user, with
[ADR-0018](./0018-multiple-instances-must-be-independent.md), section 6: the capture-phase `mousedown`
on the root also brings the keyboard back to an edit left standing. When a press lands on this
root's rows or headings while an edit is open here and DOM focus is outside this root, the listener
focuses the editor surface that last held the keyboard before the press goes on. This is the second
decision about focus made in script, made for the same reason as the first: done from C#, a round
trip later, the keys typed in between would reach the grid the user had just left. The condition
reads `document.activeElement` and no layout, and the listener is the one already attached.)*

*(Decided with the user 2026-09-29, found while building ADR-0018 section 6; the 2026-09-28
sentence could be read the other way, and the user chose this reading.)* "One ended by a press elsewhere
does not take it from a field" (the 2026-09-28 note) means a press into another field, such as the
Name Box, which keeps the focus it was given. A press on the rows is not one. Where pointing is
declared, the core suppresses the default of every press on the rows while an edit is open
(ADR-0051), so that a press which points leaves the keyboard in the edit. When such a press
commits an edit typed in the Formula Bar instead, the bar's focus is only left standing: the
keyboard stayed in the bar with no edit open, and typing there went nowhere. That focus is now
marked as left standing, as a held press's already was, and the hand-back after the commit takes
it.

*(Added 2026-09-29, decided with the user, with
[ADR-0010](./0010-chrome-seams-column-menu-editor-loading.md)'s widened hold: a press on the rows
while an edit is open starts a hold in the same listener. The keys typed after it are held, in
order, until the core has answered the press (`PressAnsweredAsync`, already asked for a held
press), and are then replayed against the mode the answer leaves. No listener is added and no
layout is read.)*

*(Added 2026-09-30, decided with the user, with
[ADR-0018](./0018-multiple-instances-must-be-independent.md), section 6: the core's own request that
an editor surface take the keyboard goes through the module, and is granted only while DOM focus is
inside this root or on nothing, the condition `reclaimFocus` already reads.)* The request is the one
made after the render that paints the Cell Editor, or the edit in the Formula Bar's text: on opening,
on F2, and after a Reject. Blazor's `FocusAsync` takes focus wherever focus is, and on a circuit it
runs when the browser acknowledges that render, a round trip after it.

- **Found by CI**, on msedge against the Server host: ED-26's test on `/sheets`. `=` was typed on
  the left Sheet and the right Sheet was pressed. Then the left editor's `FocusAsync` landed and took
  the keyboard back to the left.
- **The race was on the base before any change.** With 40 ms injected, the same steps failed 9 runs
  in 40 on the base and 8 in 40 on the branch under test. Every failure logged the same order: the
  press on the right, then the left editor taking focus.
- **Only script can tell.** C# cannot know where DOM focus is without measuring. A `focusout` from
  the other grid reaches the core too late to cancel a call already sent. Only script, at the moment
  of focusing, can tell whether the keyboard is still this grid's.
- **This is the third decision about focus made in script.** It reads `document.activeElement` and
  no layout, and it adds no listener.
- **When the request is declined, the edit is left standing**, as section 6 defines, and a press
  on this grid's rows brings the keyboard back. Keys held behind the key that opened the edit do not
  wait for a focus that will not come
  ([ADR-0010](./0010-chrome-seams-column-menu-editor-loading.md), note of the same day).
- **A Chrome's editor control no longer focuses itself.** Its context hands it a function of the
  core's, which it calls on a request it has not answered yet, once its control is painted. The core
  finds the control inside its own box, as the press back already does, so it still holds no
  reference to a control it did not render (ADR-0010). Leaving Chromes to focus themselves, and
  recording the gap, was rejected: swapping Chrome would then change who gets the keyboard.
- **Open, not decided here:** a popover's opening focus (the column menu, the filter, Find) and a
  Template cell's own focus. Each is taken a round trip after a gesture in this grid too, so the same
  race exists there in principle. Nothing has been seen to fail there. It is recorded, not built.
  *(Settled 2026-10-11, decided with the user, by
  [ADR-0204](./0204-the-page-follows-what-a-move-reveals-and-a-scripted-focus-asks-whether-the-keyboard-is-still-here.md):
  a popover's opening focus asks the editor's question first, a Wrapper's popover is handed the core's
  focus function, and a Template cell takes the keyboard through `HandKeyboardToAsync`.)*
- **Narrowed as the hand-back was** *(2026-10-01, decided with the user)*. The request also leaves a
  field beside the rows that holds the keyboard of its own, the Formula Bar's text or the Name Box (the
  band `reclaimFocus` checks, a Chrome's control inside it included), unless the core means to take the
  keyboard out of that field, which only a Reject met by a press into the Name Box does. Found on CI,
  msedge against the Server host, in two runs of four: `x` typed onto F2, a press on F5 and a press
  into the Formula Bar at once, then `7`. The core asked the Cell Editor to take the keyboard in the
  after-render of the edit `x` opened, before it had heard the press into the bar; the request landed
  after that press, DOM focus was inside the root, and the keyboard went from the bar to the Cell
  Editor. `7` then opened an edit in F5's cell, not in the bar the user had pressed. The race was on
  the base before the Pointing Scope (6 of 6 at a920922 with the bar pressed in the task that paints
  the Cell Editor). A field a press on the rows left standing is still taken.

*(Added 2026-09-30, decided with the user, with
[ADR-0058](./0058-a-formula-points-across-grids-through-a-pointing-scope.md): a press handed on
through a Pointing Scope keeps its place among the keys of the Sheet that points.)* While a grid is
pointed at, the render that says so names the root of the Sheet that points. For each primary press
the grid hands on, its capture-phase `mousedown`, the listener above, dispatches one event on that
root. The Sheet hears the event through one listener for it on its own root. It then starts the hold
it starts for a press on its own rows: the keys typed after it are held, in order, until the Sheet's
core has answered the press, and are then replayed
([ADR-0010](./0010-chrome-seams-column-menu-editor-loading.md)'s hold). *(Widened the same day,
when ticket 37 was built:)* the press also waits behind the keys typed before it that the Sheet still
holds. The pressed grid sends its press to the core itself, so it can reach the core ahead of them:
on the Server host at 0 ms, `=1+` typed and the positions grid pressed at once gave
`=XLOOKUP(...)` in 2 runs of 4, the `1+` lost. The Scope therefore answers a handed-on press only
once the Sheet's listener has passed the place the event took in its queue.

- **Why script: the ground is the first, technically required.** On a circuit, the text Point writes
  reaches the Sheet's field a round trip after the press. A key typed meanwhile reaches the field
  first, and the field's text is the newest the core hears of (ADR-0051), so the written text would
  be lost. Only the browser sees the press and the key in the order the user made them.
- **Nothing is shared between instances.** The module keeps no registry of instances. The pressed
  grid finds the Sheet's root from what its own render named, and the DOM event is the whole message.
  No listener is added on `document` or `window`, and no layout is read.
- **Nothing else in the Scope is script.** The press's default is suppressed by the grid's Blazor
  handler, as it already is for a press that points (ADR-0051), so DOM focus stays in the Sheet. The
  `cell` pointer is a class on the root. Whether a grid is pointed at is decided in C#, and it reaches
  the grid with a render. The round trip that leaves is accepted (ADR-0058, "On a circuit").

*(Added 2026-10-02, decided with the user: a press on the rows carries the paint it was made on.)*
The note of 2026-09-27 said a held press "is replayed with the coordinates the browser gave it",
and that was the defect. A replayed event's offsets are measured again, against the rows painted
at the replay. The core then resolves them against the slice and the scroll it holds when the event
arrives. A key held before the press that moved the view therefore moved the press with it.
- **Found on the Server host, at every round trip, 0 ms included.** On `/sheet`, F1 was pressed,
  `1` Enter PageDown `9` typed, F6 pressed at once and `2` Enter typed. The browser showed F6 under
  the pointer at the press (scroll offset 0, first painted row 0), and the `2` went into F18, a page
  lower. A missed click in WR-7 on CI (PR #42) was read as this, as was one on PR #45.
- **The capture-phase `mousedown` and `mouseup` note what each press or release on this grid's own
  rows was taken against.** That is the offsets the browser gave it, and the first row the Viewport
  painted (`data-ex-first-row`). It is also the horizontal scroll offset, read through the second
  entry's API, and the row order and layout the painting render carried (`data-ex-sequence`,
  `data-ex-layout`, on the Viewport). A layout is the column widths, the columns' names in order and
  the row height.
- **The core is told this just before Blazor dispatches the event.** For a press that goes on, that
  is at once; for a held one, at its replay. It is told the way a handed-on press is told
  (2026-09-30), and the event the core hears next is the one it was told of.
- **The core resolves the cell against what the press was taken against**, never against the slice,
  scroll and layout it holds by then. It keeps the last sixteen layouts it painted for that, since a
  press is answered a few round trips after it is made at most. A replayed press lands where the user
  pressed, however far the view has moved since, and the view is brought back to it, as after any
  move of the Focus ([ADR-0012](./0012-anchor-focus-and-keyboard-navigation.md)). Where the view has
  not moved, nothing scrolls.
- **A press taken on what is no longer there lands on no cell.** The cases are:
  - another row order;
  - columns renamed, reordered, added or removed since;
  - a first row off the current page;
  - a layout older than the sixteen kept.

  Its other meanings stand: it closes a popover and commits an open edit, as a press on dead space
  does. It selects nothing. Rows that were reordered under the pointer cannot be resolved by
  position, which is [ADR-0011](./0011-selection-is-rectangles-in-index-space-and-is-dropped-on-reorder.md)'s
  rule for the Selection, and resolving them against the new order is the quietly wrong answer
  (principle 1).
- **Refusing every press taken under another layout was tried first, and was wrong.** The layout is
  resolved again whenever the browser reports the box, so the first press after a page loaded was
  refused often. It was refused although no width had changed, and values typed next went into the
  wrong cells (ED-22's tests on the Server host, 5 runs in 15). A refusal is right only where the press
  cannot be resolved, so a press is now resolved against the layout it was painted under.
- **Rejected:**
  - **Asking where the pointer is at the replay** (`elementFromPoint`, or the Viewport's box). It is
    a measurement, and it answers "what is under that point now", which is the defect itself.
  - **Shifting the replay's coordinates by the scroll moved since.** That misses a slice a render
    moved, and a compressed height
    ([ADR-0053](./0053-the-scroll-height-is-compressed-above-the-browsers-layout-ceiling.md)).
  - **Holding longer, or waiting for the view to settle.** It narrows the window and does not close
    it (AGENTS.md, principle 6: an outcome never depends on timing).
- **What it costs.** One more interop message per press and per release on the rows, and nothing per
  cell or per move. It reads attributes and the scroll offset, measures nothing, and adds no
  listener.
- **Not covered, recorded:** a drag's moves, a double click, a context menu and the hover band still
  resolve against the slice the core holds when they arrive. None of them is held, so none is
  replayed after the view has moved. The window left is one render on a circuit, and the case
  measured (an unheld press straight after a scroll at 80 to 300 ms) landed where it was made.

*(Added 2026-10-02, decided with the user, with
[ADR-0070](./0070-a-consumer-gives-the-keyboard-back-and-hears-escape-leave.md): the keyboard a grid
holds is handed on to a control of its Consumer's only while it is still the grid's.)* A Consumer
that opens something of its own from a grid can ask the grid to give that thing's control the
keyboard: `HandKeyboardToAsync(control)`, in place of the control's own `FocusAsync`. ExPivot does
so for its details dialog's Close and for its details tabs. The handle's `handKeyboardTo` focuses
the control only while DOM focus is inside this root or on nothing, the condition `reclaimFocus`
reads.

- **Found on the Server host, with no latency injected, by a probe of the order of events**
  (2026-10-03). Pressed as soon as the details dialog showed, its records lost the keyboard to Close
  in 2 runs of 6. Close's `FocusAsync`, a round trip behind the render that drew the dialog, landed
  after the press (ADR-0070, "Handed on, not taken").
- **Only script can tell**, as for the third decision. C# cannot know where DOM focus is without
  measuring, and cannot recall a request it has already sent.
- **This is the sixth decision about focus made in script.** It reads `document.activeElement` and
  no layout, and it adds no listener. It is the only one that moves DOM focus out of the root, and
  only onto the element the Consumer handed over with the call. The grid keeps no reference to it.
- **A field beside the rows that holds the keyboard of its own keeps it**, as it does from the
  hand-back. A field a press on the rows left standing does not.
- **Before the grid is attached, and once it is gone, the control takes the keyboard by its own
  `FocusAsync`**, through Blazor, as it would without the grid. No script of the grid's is there to
  read where the keyboard is.

*(2026-10-05, [ADR-0142](./0142-a-write-lands-as-the-user-entered-it-and-a-change-under-the-editor-is-told.md).)* **A keyboard gesture now carries the render it was taken
against, as a press on the rows does.** The capture-phase key listener and the clipboard read — the
first and third entries — read what the painting render wrote, so that a write is judged against
what the user saw. It is not a new use, and nothing is measured.
*(2026-10-06, when it was built.)* The same reading rides on three more listeners the grid already
has, each told before Blazor dispatches what it carries: a press on an Action of the rows
(`ActionPressTakenAt`, from the press listener ED-31 added), a press into the Formula Bar
(`BarPressTakenAt`, from the existing `mousedown`), and an IME's `compositionstart` (the seventh
entry), which opens the editor. No listener was added, and none reads layout. The action press
also names the row, column and action of the cell it was on, read from the ids the render wrote, so
the core can answer a press whose click Blazor will not deliver (ADR-0142).
*(2026-10-07, ADR-0142 rewritten.)* A write is no longer judged against what the user saw: it lands
as entered. The readings that serve where a gesture lands and which order it was aimed under stay. A
reading that served only the judgement of a write is no longer made: the Formula Bar's
`BarPressTakenAt`, and the render the key field and the press listener passed along for it. No
listener is added, and nothing is measured.

*(2026-10-08, merging the two tracks of live data; [ADR-0142](./0142-a-write-lands-as-the-user-entered-it-and-a-change-under-the-editor-is-told.md)'s
section of that date.)* Four readings changed. No listener was added, and nothing is measured.
- **An action press reads its whole address at the mousedown.** The note of 2026-10-06 read the
  paint at the mousedown, but the row, column and action from the cell's ids at the release. A keyed
  row ([ADR-0140](./0140-a-row-key-names-a-row-across-versions-and-the-grid-repaints-a-changed-row-in-place.md))
  can move the same button between the two, and the old paint with the new ids named another row.
  The ids are now read with the paint and told at the release.
- **A press the platform makes a context menu of is not told.** Where Meta is the primary modifier
  (macOS), Control with the primary button sends `mousedown` and `mouseup` with button 0 and no
  `click`. Told, it stayed pending in the core. Once a later render disposed its row's component, it
  acted for a click nobody made. The existing `mousedown` reads `ctrlKey` beside the platform it
  already knows.
- **A composition carries its paint again.** The note of 2026-10-07 stopped passing a render with
  the key field's text, because the render served only the judgement of a write. It now serves which
  Selection the text was aimed with
  ([ADR-0011](./0011-selection-is-rectangles-in-index-space-and-is-dropped-on-reorder.md)'s note of
  2026-10-08). `compositionstart` reads the paint, an attribute, and the field hands it over with the
  text, as a key carries its own.
- **A press on a mark carries its paint**, as an Action press does. The marks are a row's checkbox, the
  header's, and "Mark all N rows". At the mousedown on one of this grid's own marks, the existing listener
  reads the paint the Viewport names. For the header's checkbox under a pager, it also reads the first row
  of the page that the render wrote (`data-ex-page`), and, since 2026-10-09, how many rows that page held
  (`data-ex-page-rows`), so that a press heard after the pager was removed or resized still names its page. At the release on the same mark it tells the core
  (`MarkPressTakenAt`), before Blazor dispatches the click
  ([ADR-0043](./0043-row-marks-belong-to-identity-and-are-held-by-the-consumer.md)'s note of 2026-10-08).
  A press the platform makes a context menu of tells nothing. *(2026-10-09.)* A press on a row's checkbox
  also names its row, read from its own cell's id at the mousedown, so that the core can answer a press
  whose click Blazor will not deliver (ADR-0043's note as rewritten that day). No listener was added and
  nothing is measured: it is an attribute the render wrote.


*(2026-10-15, decided with the user.)* ADR-0039 permits the Wrapper to configure MudBlazor's
existing KeyInterceptorService on the Format Cells dialog root only, so Escape and following
keys obey the frame's ordered hand-back even when the title or empty space holds focus.
This limited exception adds no Wrapper script and no core listener; the design system's
service owns attachment and removal. Other Wrapper-owned interop remains prohibited.

*(2026-10-17, ADR-0230.)* The key gate reads three more things the core renders, none of them measured
and none adding an entry: whether an Escape on the root leaves (`data-ex-escape-leaves` on the Settled
Stamp), the editing mode on the edit's surfaces (`data-ex-mode`, `data-ex-mode-version`), and the stamp's
answered count before a held press into the Name Box selects the box's text.

### Row click numbering, 2026-10-19

The already allowed row Action/Mark press descriptor and capture-phase click listener register
one row-click ticket in C# immediately. The descriptor is read at mousedown, matched at release,
and registered at the click; a keyboard or script click reads the same rendered ids then.
A Mark includes its painted `aria-checked` fact; C# decides the requested state. The click joins
the existing browser hold, and receives its Input Order number only in its turn, after earlier
held keys and presses. Its captured element is dispatched once; an explicit dispatch-finished
notification recovers an event Blazor discarded, even if only a button disappeared. Dropping
held input releases its ticket; the ticket holds only current-Window references (ADR-0160).
No listener, layout measurement, target lookup at replay or per-cell render notification is added.
