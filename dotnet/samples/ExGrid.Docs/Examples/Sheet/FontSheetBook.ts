import { CellAddress, CellRange, Culture, NumberFormat, SheetEdit, Workbook, type WorkbookDocument } from '@ex-grid/sheet-engine';

/** A short budget whose figures fill Excel's default column at its default font: in a larger font, the columns are
 * measured in its characters, so the figures still fit. */
export function fontSheetBook(): WorkbookDocument {
    const sheet = 'Sheet1';
    const workbook = new Workbook(Culture.of('en-US'), [sheet]);
    const rows: readonly (readonly string[])[] = [
        ['Line', 'Budget', 'Actual', 'Remaining'],
        ['Rent', '1250000', '1250000', '=B2-C2'],
        ['Salaries', '6400000', '5925500', '=B3-C3'],
        ['Travel', '640000', '702150', '=B4-C4'],
        ['Total', '=SUM(B2:B4)', '=SUM(C2:C4)', '=B5-C5'],
    ];
    rows.forEach((row, r) => {
        row.forEach((typed, c) => {
            workbook.do(sheet, SheetEdit.enter(new CellAddress(r, c), typed));
        });
    });
    workbook.do(sheet, SheetEdit.setNumberFormat(CellRange.parse('B2:D5'), NumberFormat.parse('#,##0;[Red](#,##0)')));
    return workbook.toDocument();
}
