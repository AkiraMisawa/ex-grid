import { useMemo, useState, type ReactElement } from 'react';
import type { GridFont } from '@ex-grid/core';
import { MantineExGrid, mantineDefaultFont, mantinePresentationDefaults } from '@ex-grid/mantine';
import { columnsFor, sizes, source } from './SizedFontParts';

// The Wrapper's defaults, whose family the grid paints in where the font names none: the measure is asked of the same.
const wrapperDefaults = mantinePresentationDefaults(mantineDefaultFont);
// '' leaves the family to the Wrapper's stack. The grid's own font, a size and a family, is measured by the browser;
// a font given with widths is the Wrapper's offline one.
const families: readonly string[] = ['', 'Georgia, serif', 'ui-monospace, monospace'];

export default function SizedFontGridMantine(): ReactElement {
    const [sizePx, setSizePx] = useState(13);
    const [family, setFamily] = useState('');
    const [fit, setFit] = useState(false);
    const font = useMemo((): GridFont => (family === '' ? { sizePx } : { sizePx, family }), [sizePx, family]);
    // Sized for the font: the browser's widths of it in this document, the ones the grid charges, read once and shared.
    const columns = useMemo(() => columnsFor(fit ? { density: 'standard', font, document, presentationDefaults: wrapperDefaults } : undefined), [fit, font]);
    return (
        <>
            <div className="bar">
                <label>
                    Size{' '}
                    <select value={sizePx} onChange={event => { setSizePx(Number(event.target.value)); }}>
                        {sizes.map(px => <option key={px} value={px}>{px}px</option>)}
                    </select>
                </label>
                <label>
                    Family{' '}
                    <select value={family} onChange={event => { setFamily(event.target.value); }}>
                        {families.map(name => <option key={name} value={name}>{name === '' ? 'the Wrapper\'s' : name}</option>)}
                    </select>
                </label>
                <label>
                    <input type="checkbox" checked={fit} onChange={event => { setFit(event.target.checked); }} />{' '}
                    Size the figures for the font
                </label>
            </div>
            <MantineExGrid withBorder source={source} columns={columns} font={font} density="standard" viewportHeight={300} viewportWidth="stretch" />
        </>
    );
}
