import { useEffect, useState, useSyncExternalStore, type ReactElement } from 'react';
import { Temporal } from 'temporal-polyfill';
import { Anchor, Button, Group, Switch, Text } from '@mantine/core';
import { GridSource, type GridSourceState } from '@ex-grid/core';
import { MantineExGrid } from '@ex-grid/mantine';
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

export default function ExportGridMantine(): ReactElement {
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
            <Group gap="xs" mb="sm">
                <Button size="xs" variant="outline" onClick={writeCsv}>Export .csv</Button>
                <Button size="xs" variant="outline" onClick={() => { void writeXlsx(); }}>Export .xlsx</Button>
                <Switch size="xs" ml="auto" label="In the .csv, write Note for a spreadsheet to read as text"
                    checked={notesAsText} onChange={event => { setNotesAsText(event.currentTarget.checked); }} />
            </Group>
            <MantineExGrid withBorder source={source} columns={columns} temporal={Temporal} viewportHeight={280} viewportWidth="stretch" />
            {file === undefined
                ? <Text size="sm" mt="sm">Filter or sort the grid, then export: the file holds every row of the result, in the grid's order.</Text>
                : <Text size="sm" mt="sm"><Anchor size="sm" href={file.link} download={file.name}>Download {file.name}</Anchor> {file.said}</Text>}
            {file?.firstLines !== undefined && <pre style={{ margin: '8px 0 0', overflow: 'auto', fontSize: 12 }}>{file.firstLines}</pre>}
        </>
    );
}
