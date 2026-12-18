import { useMemo, useState, type ReactElement } from 'react';
import type { GridFont } from '@ex-grid/core';
import { ExGrid } from '@ex-grid/react';
import { columnsFor, sizes, source } from './SizedFontParts';

// '' leaves the family to the stylesheet's, or to a Wrapper's.
const families: readonly string[] = ['', 'Georgia, serif', 'ui-monospace, monospace'];

export default function SizedFontGrid(): ReactElement {
    const [sizePx, setSizePx] = useState(13);
    const [family, setFamily] = useState('');
    const [fit, setFit] = useState(false);
    const font = useMemo((): GridFont => (family === '' ? { sizePx } : { sizePx, family }), [sizePx, family]);
    // Sized for the font: the browser's widths of it in this document, the ones the grid charges, read once and shared.
    const columns = useMemo(() => columnsFor(fit ? { density: 'standard', font, document } : undefined), [fit, font]);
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
                        {families.map(name => <option key={name} value={name}>{name === '' ? 'the stylesheet\'s' : name}</option>)}
                    </select>
                </label>
                <label>
                    <input type="checkbox" checked={fit} onChange={event => { setFit(event.target.checked); }} />{' '}
                    Size the figures for the font
                </label>
            </div>
            <ExGrid source={source} columns={columns} font={font} density="standard" viewportHeight={300} viewportWidth="stretch" />
        </>
    );
}
