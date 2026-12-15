import { useEffect, useState, useSyncExternalStore, type ReactElement } from 'react';
import { Temporal } from 'temporal-polyfill';
import { Button, FormControlLabel, Link, Stack, Switch, Typography } from '@mui/material';
import { GridSource, type GridSourceState } from '@ex-grid/core';
import { MuiExGrid } from '@ex-grid/mui';
import { csv, xlsx } from './ExportFiles';
import { columns, notedTrades, numberFormats, typedByPeople, type NotedTrade } from './ExportedTrades';

const source = GridSource.from(notedTrades());
const count = new Intl.NumberFormat('en-US');

const subscribe = (listener: () => void): (() => void) => source.subscribe(listener);
const snapshot = (): GridSourceState<NotedTrade> => source.snapshot();

/** A file the page wrote, and the rows it was written from. */
interface Written {
    readonly rows: readonly NotedTrade[];
    readonly name: string;
    readonly link: string;
    readonly said: string;
    readonly firstLines?: string;
}

export default function ExportGridMui(): ReactElement {
    // The source holds the whole result, under the Filter and Sorts in force. The grid holds only the rows it paints.
    const { window: rows } = useSyncExternalStore(subscribe, snapshot);
    const [notesAsText, setNotesAsText] = useState(true);
    const [written, setWritten] = useState<Written | undefined>(undefined);
    // The download link's address is the browser's to free once it is replaced.
    useEffect(() => () => { if (written !== undefined) URL.revokeObjectURL(written.link); }, [written]);
    // A file written from an earlier result is not the grid's any more: its link goes when the result changes.
    const file = written?.rows === rows ? written : undefined;

    const writeCsv = (): void => {
        const text = csv(rows, columns, notesAsText ? typedByPeople : new Set());
        // A byte order mark first, or Excel reads a UTF-8 file in the machine's own code page.
        const blob = new Blob(['﻿', text], { type: 'text/csv;charset=utf-8' });
        setWritten({
            rows, name: 'trades.csv', link: URL.createObjectURL(blob),
            said: `${count.format(rows.length)} trades, ${count.format(blob.size)} bytes. It begins:`,
            firstLines: text.split('\r\n').slice(0, 4).join('\n'),
        });
    };

    // A browser application hands the Blob to a link. A server would write the same cells to a response.
    const writeXlsx = async (): Promise<void> => {
        const blob = await xlsx('Trades', rows, columns, numberFormats);
        setWritten({
            rows, name: 'trades.xlsx', link: URL.createObjectURL(blob),
            said: `${count.format(rows.length)} trades, ${count.format(blob.size)} bytes. Note is written as text, which a spreadsheet does not evaluate.`,
        });
    };

    return (
        <>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
                <Button size="small" variant="outlined" onClick={writeCsv}>Export .csv</Button>
                <Button size="small" variant="outlined" onClick={() => { void writeXlsx(); }}>Export .xlsx</Button>
                <FormControlLabel sx={{ ml: 'auto !important', mr: 0 }} label="In the .csv, write Note for a spreadsheet to read as text"
                    control={<Switch size="small" checked={notesAsText} onChange={event => { setNotesAsText(event.target.checked); }} />} />
            </Stack>
            <MuiExGrid source={source} columns={columns} temporal={Temporal} viewportHeight={280} viewportWidth="stretch" />
            {file === undefined
                ? <Typography variant="body2" sx={{ mt: 1.5 }}>Filter or sort the grid, then export: the file holds every row of the result, in the grid's order.</Typography>
                : <Typography variant="body2" sx={{ mt: 1.5 }}><Link href={file.link} download={file.name}>Download {file.name}</Link> {file.said}</Typography>}
            {file?.firstLines !== undefined && <pre style={{ margin: '8px 0 0', overflow: 'auto', fontSize: 12 }}>{file.firstLines}</pre>}
        </>
    );
}
