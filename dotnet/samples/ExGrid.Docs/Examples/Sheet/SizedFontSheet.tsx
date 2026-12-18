import { useMemo, useState, type ReactElement } from 'react';
import type { GridFont } from '@ex-grid/core';
import { ExSheet } from '@ex-grid/sheet-react';
import { fontSheetBook } from './FontSheetBook';

const sizes: readonly number[] = [11, 13, 16, 18];
// '' leaves the family to the stylesheet's.
const families: readonly string[] = ['', 'Georgia, serif', 'ui-monospace, monospace'];
const book = fontSheetBook();
const size = { rows: 8, columns: 6 };

export default function SizedFontSheet(): ReactElement {
    const [sizePx, setSizePx] = useState(16);
    const [family, setFamily] = useState('');
    const font = useMemo((): GridFont => (family === '' ? { sizePx } : { sizePx, family }), [sizePx, family]);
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
            </div>
            <ExSheet document={book} font={font} sheetSize={size} viewportHeight={260} viewportWidth="stretch" showSheetTabs={false} />
        </>
    );
}
