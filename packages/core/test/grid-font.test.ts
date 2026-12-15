// @vitest-environment happy-dom
// Layer 2 (ADR-0630): a grid given a font, mounted in the DOM emulation, with the browser's reading of the font told by
// the harness (Told.readFont). The ledger is the document's, and the file's tests share one document, so each test
// uses sizes no other test of the file uses.
import { afterEach, describe, expect, it } from 'vitest';
import { CellTextMetrics } from '../src/columns/cell-text-metrics';
import type { FontKey } from '../src/columns/measured-font';
import type { GridColumn } from '../src/dom/grid-column';
import { GridPresentationDefaults } from '../src/grid-presentation-defaults';
import type { FontProblem, GridOptions } from '../src/dom/grid-view';
import { mount, painted, rowsOf, unmountAll } from './grid-harness';

afterEach(unmountAll);

interface Amount { readonly id: string; readonly value: number }
const columns: readonly GridColumn<Amount>[] = [
    { name: 'Id', type: 'text', value: row => row.id, width: 60 },
    { name: 'Value', type: 'number', value: row => row.value, width: 90 },
];
const rows: readonly Amount[] = [{ id: 'a', value: 1 }, { id: 'b', value: 123_456_789 }];
const options = (font: GridOptions<Amount>['font'], more: Partial<GridOptions<Amount>> = {}): GridOptions<Amount> =>
    ({ columns, rows, rowHeight: 26, viewportHeight: 300, ...(font === undefined ? {} : { font }), ...more });
const hashed = (root: HTMLElement, row: number): boolean => rowsOf(root)[row]?.children[1]?.querySelector('.ex-hashes') !== null;
const token = (root: HTMLElement, name: string): string => root.style.getPropertyValue(name).trim();

// A fallback face with narrow digits, and the web face that arrives with wide ones.
const fallback = (glyph: string, key: FontKey): number => key.sizePx * (/[0-9]/u.test(glyph) ? 0.4 : 0.3);
const arrived = (glyph: string, key: FontKey): number => key.sizePx * (/[0-9]/u.test(glyph) ? 0.9 : 0.5);

describe('a grid given a font', () => {
    it('ADR-0630 section 1: writes its size and family on the root, the family its Wrapper\'s where it gives none', async () => {
        const { root, told } = mount(options({ sizePx: 13 }));
        await painted();
        expect(token(root, '--ex-font-size')).toBe('13px');
        expect(token(root, '--ex-font-family')).toBe('system-ui, sans-serif');
        expect(told.fontReads).toEqual([{ sizePx: 13, family: 'system-ui, sans-serif' }]);
        const wrapped = mount(options({ sizePx: 13 }, {
            presentationDefaults: new GridPresentationDefaults({ wideWidthPx: 14, digitWidthPx: 9, narrowWidthPx: 6, fontSizePx: 14, fontFamily: 'Roboto, sans-serif' }),
        }));
        await painted();
        expect(token(wrapped.root, '--ex-font-family')).toBe('Roboto, sans-serif');
        expect(wrapped.told.fontReads).toEqual([{ sizePx: 13, family: 'Roboto, sans-serif' }]);
    });

    it('ADR-0630 section 1: a grid given no font writes no family, and reads nothing', async () => {
        const { root, told } = mount(options(undefined));
        await painted();
        expect(token(root, '--ex-font-family')).toBe('');
        expect(told.fontReads).toEqual([]);
        expect(told.fontListeners).toBe(0);
    });

    it('ADR-0630 section 2: grids of 12px and 16px stand on one page, each judging #### by its own widths, and ten grids of one font read it once', async () => {
        const small = mount(options({ sizePx: 12, family: 'Arial' }));
        const large = mount(options({ sizePx: 16, family: 'Arial' }));
        const more = Array.from({ length: 9 }, () => mount(options({ sizePx: 12, family: 'Arial' })));
        await painted();
        expect(hashed(small.root, 1)).toBe(false);
        expect(hashed(large.root, 1)).toBe(true);
        expect(hashed(large.root, 0)).toBe(false);
        expect([small, large, ...more].flatMap(({ told }) => told.fontReads)).toEqual([{ sizePx: 12, family: 'Arial' }, { sizePx: 16, family: 'Arial' }]);
        expect(more.every(({ root }) => !hashed(root, 1))).toBe(true);
    });

    it('ADR-0630 section 3: the font is read as the grid takes it, never as it scrolls, renders or takes the same options again', async () => {
        const { view, told } = mount(options({ sizePx: 15 }));
        await painted();
        told.viewport({ contentHeightPx: 120 });
        view.update(options({ sizePx: 15 }));
        view.update(options({ sizePx: 15 }, { rowHeight: 30 }));
        await painted();
        expect(told.fontReads).toHaveLength(1);
    });

    it('ADR-0630 section 2: explicit Cell Metrics beat the font, which is then not read', async () => {
        const { root, told } = mount(options({ sizePx: 17 }, {
            rowHeight: 26, cellMetrics: new CellTextMetrics({ digitWidthPx: 2, cellHorizontalPaddingPx: 4 }),
        }));
        await painted();
        expect(told.fontReads).toEqual([]);
        expect(token(root, '--ex-font-size')).toBe('17px');
        expect(hashed(root, 1)).toBe(false);
    });

    it('ADR-0630 section 4: a face of its family loading has the font read again once for every grid, and #### follows', async () => {
        const family = 'Web Face, sans-serif';
        const one = mount(options({ sizePx: 11, family }), { glyphWidth: fallback });
        const two = mount(options({ sizePx: 11, family }), { glyphWidth: fallback });
        await painted();
        expect(hashed(one.root, 1)).toBe(false);
        // The face arrives, and its digits are wider than the fallback's.
        one.told.glyphWidth = arrived;
        two.told.glyphWidth = arrived;
        const cause = {};
        one.told.fontsLoaded(['web face'], 'loaded', cause);
        two.told.fontsLoaded(['web face'], 'loaded', cause);
        await painted();
        expect(one.told.fontReads.length + two.told.fontReads.length).toBe(2);
        expect(hashed(one.root, 1)).toBe(true);
        expect(hashed(two.root, 1)).toBe(true);
        // A face of another family is no business of these grids'.
        one.told.fontsLoaded(['other'], 'loaded', {});
        expect(one.told.fontReads.length + two.told.fontReads.length).toBe(2);
    });

    it('ADR-0630 section 4: a font read while its face was loading is read again by a later grid, though the grid that read it is gone', async () => {
        const family = 'Late Face, sans-serif';
        const early = mount(options({ sizePx: 17, family }), { glyphWidth: fallback, fontSettled: () => false });
        await painted();
        expect(hashed(early.root, 1)).toBe(false);
        // The only grid of the font goes before its face loads, so no grid hears the load.
        early.view.destroy();
        const later = mount(options({ sizePx: 17, family }), { glyphWidth: arrived });
        await painted();
        expect(later.told.fontReads).toEqual([{ sizePx: 17, family }]);
        expect(hashed(later.root, 1)).toBe(true);
    });

    it('ADR-0630 section 4: a face of its family that failed is told, and the grid stays on what it measured', async () => {
        const problems: FontProblem[] = [];
        const { told } = mount(options({ sizePx: 19, family: '"Missing Face", serif' }, { rowHeight: 30, onFontProblem: problem => { problems.push(problem); } }));
        await painted();
        told.fontsLoaded(['missing face'], 'failed');
        told.fontsLoaded(['someone else'], 'failed');
        expect(problems).toEqual([{ font: { sizePx: 19, family: '"Missing Face", serif' }, family: 'missing face' }]);
        expect(told.fontReads).toHaveLength(1);
    });

    it('ADR-0630 section 4 / ADR-0018: the grid hears the fonts only while it has a font, and not once destroyed', async () => {
        const { view, told } = mount(options({ sizePx: 21 }, { rowHeight: 30 }));
        await painted();
        expect(told.fontListeners).toBe(1);
        view.update(options(undefined));
        expect(told.fontListeners).toBe(0);
        view.update(options({ sizePx: 21 }, { rowHeight: 30 }));
        expect(told.fontListeners).toBe(1);
        view.destroy();
        expect(told.fontListeners).toBe(0);
    });

    it('ADR-0630 sections 1 and 5: a font that cannot be drawn is refused whole, and the grid stays as it was', async () => {
        const { root, view } = mount(options({ sizePx: 13 }));
        await painted();
        expect(() => { view.update(options({ sizePx: 22 })); }).toThrow(/taller than the row \(26px\)/u);
        expect(() => { view.update(options({ family: '' })); }).toThrow(/font\.family/u);
        expect(() => { view.update(options({ sizePx: 13 }, { onFontProblem: 1 as unknown as () => void })); }).toThrow(/onFontProblem is a function/u);
        expect(token(root, '--ex-font-size')).toBe('13px');
    });
});
