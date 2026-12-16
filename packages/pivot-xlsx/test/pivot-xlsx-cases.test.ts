// Layer 1: the shared cases of a Pivot Report written to .xlsx (tests/cases/pivot; ADR-0640, ADR-0370 section 2), kinds
// "pivotXlsx" and "pivotXlsxFormat", run against @ex-grid/pivot-xlsx. A writer of .xlsx has no differential run, so these
// cases are what holds this package to ExPivot.Xlsx, whose runner is
// dotnet/tests/ExPivot.Xlsx.Tests/Cases/PivotXlsxCaseTests.cs and the one that writes the answers.
// tests/cases/README.md says what a file holds.
import { heldCulture } from '@ex-grid/data';
import { LocalPivotReportSource, pivotWordIdList, type PivotReportSettings } from '@ex-grid/pivot-engine';
import { describe, expect, it } from 'vitest';
import { partsOf } from '../../data-xlsx/test/xlsx-case-io';
import { array, caseFiles, inherited, layoutOf, must, text, wordsOf, type Json, type JsonObject } from '../../pivot-engine/test/cases';
import { open } from '../../pivot-engine/test/source-cases';
import { excelFormatCode, PivotXlsxError, writePivotReportXlsx } from '../src/index';

// The parts of the file a case's answer holds: the others say nothing of the report.
const held = ['xl/styles.xml', 'xl/sharedStrings.xml', 'xl/worksheets/sheet1.xml'];

// The settings a report is written under: the case's locale and named words, as a report source case asks a Window.
function settingsOf(file: JsonObject, entry: JsonObject): PivotReportSettings {
    const label = wordsOf(inherited(file, entry, 'words'));
    const words: Record<string, string> = {};
    if (label !== undefined) {
        for (const id of pivotWordIdList()) {
            const word = label(id);
            if (word !== undefined) words[id] = word;
        }
    }
    return { locale: text(inherited(file, entry, 'locale')), words };
}

/** What the package answers to a case: the report's counts, the formats not carried and the parts written, or how it was refused. */
async function answerOf(file: JsonObject, entry: JsonObject): Promise<Json> {
    const bench = open(file, entry);
    const reports = new LocalPivotReportSource(bench.source);
    try {
        const sheetName = entry['sheetName'];
        const maxLeaves = entry['maxLeaves'];
        const written = await writePivotReportXlsx(reports, layoutOf(must(entry, 'layout')), {
            settings: settingsOf(file, entry),
            ...(sheetName === undefined ? {} : { sheetName: text(sheetName) }),
            ...(typeof maxLeaves === 'number' ? { maxLeaves } : {}),
        });
        const parts = array(await partsOf(written.file)).filter(part => held.includes(text(array(part)[0] ?? null))); // oxlint-disable-line ex-grid/no-stand-in-default -- a part with no name is refused by text()
        return {
            rowCount: written.rowCount, columnCount: written.columnCount,
            notCarried: written.notCarried.map(field => ({ valueField: field.valueField, caption: field.caption, format: field.format })),
            parts,
        };
    } catch (error) { // oxlint-disable-line ex-grid/no-catch -- a refusal is the case's answer, compared below
        if (error instanceof PivotXlsxError) {
            return { refused: error.reason, saying: error.message, ...(error.sourceRefusal === undefined ? {} : { source: error.sourceRefusal.kind }) };
        }
        if (error instanceof TypeError) return { refusal: 'argument', saying: error.message };
        throw error;
    } finally {
        reports.dispose();
    }
}

for (const file of caseFiles('pivotXlsx')) {
    describe(`pivot/${file.file}`, () => {
        for (const entry of file.cases) {
            it(text(must(entry, 'name')), async () => {
                expect(await answerOf(file.document, entry)).toEqual(must(entry, 'expect'));
            });
        }
    });
}

for (const file of caseFiles('pivotXlsxFormat')) {
    describe(`pivot/${file.file}`, () => {
        for (const entry of file.cases) {
            it(text(must(entry, 'name')), () => {
                const culture = heldCulture(text(inherited(file.document, entry, 'locale')));
                if (culture === undefined) throw new Error('The case names a culture the family does not hold.');
                const codes = array(must(entry, 'formats')).map(format => {
                    const code = excelFormatCode(text(format), culture.number);
                    return code === undefined ? null : code;
                });
                expect(codes).toEqual(must(entry, 'expect'));
            });
        }
    });
}
