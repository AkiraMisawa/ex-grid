namespace ExGrid.Docs.Examples.Sheet;

using System.Globalization;
using ExSheet.Engine;

/// <summary>A short budget whose figures fill Excel's default column at its default font: in a larger font, the
/// columns are measured in its characters, so the figures still fit.</summary>
public static class FontSheetBook
{
    /// <summary>The budget, as a Sheet Document.</summary>
    public static SheetDocument Document()
    {
        var workbook = new Workbook(CultureInfo.GetCultureInfo("en-US"));
        var sheet = workbook.Sheets[0];
        string[][] rows =
        [
            ["Line", "Budget", "Actual", "Remaining"],
            ["Rent", "1250000", "1250000", "=B2-C2"],
            ["Salaries", "6400000", "5925500", "=B3-C3"],
            ["Travel", "640000", "702150", "=B4-C4"],
            ["Total", "=SUM(B2:B4)", "=SUM(C2:C4)", "=B5-C5"],
        ];
        for (var r = 0; r < rows.Length; r++)
            for (var c = 0; c < rows[r].Length; c++)
                workbook.Do(sheet.Name, SheetEdit.Enter(new CellAddress(r, c), rows[r][c]));
        workbook.Do(sheet.Name, SheetEdit.SetNumberFormat(CellRange.Parse("B2:D5"), NumberFormat.Parse("#,##0;[Red](#,##0)")));
        return workbook.ToDocument(sheet.Name);
    }
}
