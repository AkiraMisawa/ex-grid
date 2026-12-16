import { useMemo, useRef, useState, type ReactElement } from 'react';
import { CellAddress, SheetEdit, SheetRefusedError, type WorkbookDocument } from '@ex-grid/sheet-engine';
import type { ExSheetApi } from '@ex-grid/sheet-react';
import { MantineExSheet } from '@ex-grid/sheet-mantine';
import { protectedExpenses } from './Expenses';

// Under a MantineProvider, with @mantine/core/styles.css, @ex-grid/mantine/styles.css and
// @ex-grid/sheet-mantine/styles.css loaded: the tab's menu and Format Cells' Protection tab are Mantine's components.
export default function ProtectedSheetMantine(): ReactElement {
    // The claim, protected: only the quantities and the unit costs, B2:C6, are unlocked.
    const opened = useMemo(protectedExpenses, []);
    const sheet = useRef<ExSheetApi>(null);
    const [isProtected, setIsProtected] = useState(true);
    const [said, setSaid] = useState('');

    const run = (command: (api: ExSheetApi) => void): void => {
        const api = sheet.current;
        if (api === null) throw new Error('The Sheet is not mounted.');
        try {
            command(api);
            setSaid('');
        } catch (error) {
            if (!(error instanceof SheetRefusedError)) throw error;
            setSaid(error.message);
        }
    };

    // The document is heard on every change, a switch of protection included: from the menu, or from your code.
    const heard = (document: WorkbookDocument): void => {
        const now = document.sheets.some(each => each.isProtected);
        if (now !== isProtected) setSaid('');
        setIsProtected(now);
    };

    // Your code switches protection whatever the user is offered. It is not a step: the undo stack is emptied.
    const flip = (): void => {
        run(api => {
            if (isProtected) api.unprotectSheet();
            else api.protectSheet();
        });
    };

    // The engine judges your code's writes as it judges the user's: D7 is Locked, so this is refused while the Sheet is
    // protected, and the refusal names the cell.
    const clearTotal = (): void => { run(api => { api.do(SheetEdit.enter(CellAddress.parse('D7'), '0')); }); };

    return (
        <>
            <div className="bar">
                <button type="button" onClick={flip}>{isProtected ? 'Unprotect from code' : 'Protect from code'}</button>
                <button type="button" onClick={clearTotal}>Write 0 into D7 from code</button>
                <span>{isProtected ? 'Sheet1 is protected.' : 'Sheet1 is not protected.'} {said}</span>
            </div>
            {/* allowSheetProtection puts Protect Sheet and Unprotect Sheet in the tab's menu. It is off unless you set it. */}
            <MantineExSheet withBorder ref={sheet} document={opened} allowSheetProtection
                onWorkbookChanged={heard}
                viewportHeight={460} viewportWidth="stretch" />
        </>
    );
}
