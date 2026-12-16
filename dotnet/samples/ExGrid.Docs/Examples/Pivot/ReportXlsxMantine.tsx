import { useEffect, useState, type ReactElement } from 'react';
import { LocalPivotReportSource, RecordPivotSource, createPivotLayout, type PivotLayout } from '@ex-grid/pivot-engine';
import { Anchor, Button, Group, Text } from '@mantine/core';
import { MantinePivot } from '@ex-grid/pivot-mantine';
import { PivotXlsxError, writePivotReportXlsx } from '@ex-grid/pivot-xlsx';
import { salesFields, sampleSales } from './SalesData';

// Made once, outside the component: a new source is a refresh.
const source = new RecordPivotSource(sampleSales(), salesFields);

const firstLayout: PivotLayout = createPivotLayout({
    filters: ['Channel'],
    rows: ['Region', 'Country'],
    columns: ['Year'],
    values: [{ field: 'Revenue', aggregation: 'sum', numberFormat: '#,##0' }],
});

// Under a MantineProvider, with @mantine/core/styles.css, @ex-grid/mantine/styles.css and
// @ex-grid/pivot-mantine/styles.css loaded.
export default function ReportXlsxMantine(): ReactElement {
    // Held here, so the layout written is the one on screen, with every change the user made to it.
    const [layout, setLayout] = useState(firstLayout);
    const [said, setSaid] = useState('');
    const [file, setFile] = useState<string | undefined>(undefined);
    // The download link's address is the browser's to free once it is replaced.
    useEffect(() => () => { if (file !== undefined) URL.revokeObjectURL(file); }, [file]);

    // The report is asked of a report source over the same Pivot Source, whole and as it stands now, and written as
    // the cells it shows. A browser application hands the Blob to a link; a server would write it to a response.
    const write = async (): Promise<void> => {
        const reports = new LocalPivotReportSource(source);
        try {
            const written = await writePivotReportXlsx(reports, layout, { sheetName: 'Sales' });
            setFile(URL.createObjectURL(written.file));
            // A number format Excel has no code for is said, and its cells are numbers in General.
            const notCarried = written.notCarried.map(field => ` The format '${field.format}' of ${field.caption} was not carried.`).join('');
            setSaid(`Wrote ${written.rowCount.toLocaleString('en-US')} rows and ${written.columnCount.toLocaleString('en-US')} columns, ${written.file.size.toLocaleString('en-US')} bytes.${notCarried}`);
        } catch (refused) {
            // Nothing was written: the source refused, the report does not fit a worksheet, or a label does not fit a cell.
            if (!(refused instanceof PivotXlsxError)) throw refused;
            setFile(undefined);
            setSaid(refused.message);
        } finally {
            reports.dispose();
        }
    };

    return (
        <>
            <Group mb="sm">
                <Button size="xs" onClick={() => { void write(); }}>Write this report to .xlsx</Button>
                {file !== undefined && <Anchor size="sm" href={file} download="sales.xlsx">Download sales.xlsx</Anchor>}
                <Text size="sm">{said}</Text>
            </Group>
            <MantinePivot withBorder source={source} layout={layout} onLayoutChanged={({ layout: next }) => { setLayout(next); }} viewportHeight={360} />
        </>
    );
}
