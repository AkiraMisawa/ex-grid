// A culture that carries a Consumer's own conventions (ADR-0511), as the Sheet engine meets one: refused by
// name. The engine holds its own cultures and corrects their text to Excel's by name (ADR-0071), so such a
// culture would be read as its name's in some places and not in others (ADR-0511 section 4). The C# engine
// refuses it too (ExSheet.Engine.Tests' CultureTests).
import { describe, expect, it } from 'vitest';
import { Culture } from '../src/culture';

// What `localeWith('de-DE', { number: { group: "'" } })` of @ex-grid/data writes, which this package does not depend on.
const german = 'de-DE-x-exgrid-pmrg45ln-mjsxeir2-pmrgo4tp-ovyceorc-e4rh27i';

describe("a culture with a Consumer's own conventions", () => {
    it('ADR-0511 section 4: a Sheet refuses it by name, in any case, and never reads it as the plain culture', () => {
        expect(() => Culture.of(german)).toThrow(RangeError);
        expect(() => Culture.of(german)).toThrow(`The locale '${german}' carries a Consumer's own conventions, which a Sheet does not read yet (ADR-0511, section 4).`);
        expect(() => Culture.of(german.toUpperCase())).toThrow(/carries a Consumer's own conventions/u);
        expect(Culture.of('de-DE').data.numberGroupSeparator).toBe('.');
    });
});
