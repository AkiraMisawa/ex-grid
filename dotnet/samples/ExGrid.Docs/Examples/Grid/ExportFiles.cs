using System.Globalization;
using System.Text;
using ExGrid.Data.Xlsx;

namespace ExGrid.Docs.Examples.Grid;

/// <summary>The files this page writes when its user asks for one: the grid's columns over the rows it is given,
/// which are the source's whole result and not the rows the grid has painted. It is the page's own code, some
/// seventy lines over <c>ExGrid.Data.Xlsx</c>, because what a file holds is the page's to decide.</summary>
public static class ExportFiles
{
    /// <summary>The rows as CSV (RFC 4180): values, not the text the cells show, so a program reads the file the
    /// same in every culture. A number is written in invariant digits and a date as ISO 8601.</summary>
    /// <param name="rows">The rows, in the order the file lists them.</param>
    /// <param name="columns">The columns, in the file's order.</param>
    /// <param name="typedByPeople">The names of the columns whose text people typed. A spreadsheet reads
    /// <c>=1+1</c> in a CSV as a formula, so the text of these columns is written for one to read as text.</param>
    public static string Csv<TRow>(IReadOnlyList<TRow> rows, IReadOnlyList<GridColumn<TRow>> columns, IReadOnlySet<string> typedByPeople)
    {
        var csv = new StringBuilder();
        csv.AppendJoin(',', columns.Select(column => Quoted(column.Header))).Append("\r\n");
        foreach (var row in rows)
        {
            csv.AppendJoin(',', columns.Select(column =>
            {
                var field = Field(column, column.Value(row));
                return Quoted(typedByPeople.Contains(column.Name) ? AsText(field) : field);
            })).Append("\r\n");
        }
        return csv.ToString();
    }

    /// <summary>Text a spreadsheet would read as a formula, written after a single quote, so that it reads text
    /// that begins with a quote. Only for a column people type into: on a number it would turn <c>-5</c> into text.</summary>
    public static string AsText(string text) =>
        text.Length > 0 && "=+-@\t\r\n＝＋－＠".Contains(text[0]) ? "'" + text : text;

    // A field with a comma, a quote or a line break is quoted, and a quote in it doubled.
    private static string Quoted(string field) =>
        field.AsSpan().IndexOfAny(",\"\r\n") < 0 ? field : $"\"{field.Replace("\"", "\"\"")}\"";

    private static string Field<TRow>(GridColumn<TRow> column, object? value) => (column.Type, value) switch
    {
        (_, null) => "",
        (ColumnType.Text, string text) => text,
        (ColumnType.Number, IFormattable number) => number.ToString(null, CultureInfo.InvariantCulture),
        (ColumnType.Date, DateOnly date) => date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
        (ColumnType.Boolean, bool flag) => flag ? "TRUE" : "FALSE",
        // Said, not guessed: a value this page never taught the file to write.
        _ => throw new NotSupportedException($"The column '{column.Name}' holds a {value.GetType().Name}, which this export does not write."),
    };

    /// <summary>The rows as an <c>.xlsx</c> workbook of one sheet, with the rows as an Excel Table: a number is a
    /// number Excel sums, a date a date, and text is text, which Excel never evaluates whatever it begins with.</summary>
    /// <param name="sheetName">The sheet's name, and the Table's.</param>
    /// <param name="rows">The rows, in the order the file lists them.</param>
    /// <param name="columns">The columns, in the file's order.</param>
    /// <param name="numberFormats">Excel's Number Format for a column, by its name, as <c>#,##0</c>. A column
    /// without one is shown as Excel shows any number.</param>
    public static async Task<byte[]> XlsxAsync<TRow>(string sheetName, IReadOnlyList<TRow> rows, IReadOnlyList<GridColumn<TRow>> columns,
        IReadOnlyDictionary<string, string> numberFormats)
    {
        // A cell names its Number Format through a cell format of the styles part. 0 is the workbook's default;
        // a date and each format asked for get one of their own, from the first id a workbook may define (164).
        List<string> formats = ["yyyy-mm-dd", .. numberFormats.Values.Distinct()];
        var styles = XlsxStyles.Default with
        {
            NumberFormats = formats.Select((format, at) => (format, at)).ToDictionary(f => 164 + f.at, f => f.format),
            CellFormats = [.. XlsxStyles.Default.CellFormats, .. formats.Select((_, at) => new XlsxCellFormat(NumberFormatId: 164 + at))],
        };
        int StyleOf(GridColumn<TRow> column) =>
            column.Type == ColumnType.Date ? 1
            : numberFormats.TryGetValue(column.Name, out var format) ? 1 + formats.IndexOf(format)
            : 0;

        using var file = new MemoryStream();
        await using (var book = XlsxWriter.Create(file, new XlsxWriteOptions { Styles = styles }))
        {
            var sheet = book.AddSheet(sheetName, [new XlsxColumn(0, columns.Count - 1, Width: 14)]);
            string[] headers = [.. columns.Select(column => column.Header)];
            // A Table gives the file Excel's filter buttons and banded rows. It holds at least one row.
            if (rows.Count > 0)
                sheet.AddTable(new XlsxTable(sheetName, HeaderRow: 0, FirstColumn: 0, headers, rows.Count));
            for (var c = 0; c < headers.Length; c++)
                sheet.Write(new XlsxCell(0, c, XlsxCellType.SharedString, null, Text: headers[c]));
            for (var r = 0; r < rows.Count; r++)
            {
                for (var c = 0; c < columns.Count; c++)
                {
                    if (Cell(r + 1, c, columns[c], columns[c].Value(rows[r]), StyleOf(columns[c])) is { } cell)
                        sheet.Write(cell);
                }
                // Hand the writer's buffer on every thousand rows, so a large result is not held twice.
                if (r % 1_000 == 999) await sheet.FlushAsync();
            }
            await book.CompleteAsync();
        }
        return file.ToArray();
    }

    // The day Excel counts dates from: a date in a cell is the number of days since it.
    private static readonly DateOnly DayZero = new(1899, 12, 30);

    private static XlsxCell? Cell<TRow>(int row, int at, GridColumn<TRow> column, object? value, int style) => (column.Type, value) switch
    {
        // An empty cell is no cell.
        (_, null) => null,
        (ColumnType.Text, string text) => new XlsxCell(row, at, XlsxCellType.SharedString, null, Text: text),
        (ColumnType.Number, IFormattable number) => new XlsxCell(row, at, XlsxCellType.Number, number.ToString(null, CultureInfo.InvariantCulture), StyleIndex: style),
        (ColumnType.Date, DateOnly date) => new XlsxCell(row, at, XlsxCellType.Number, (date.DayNumber - DayZero.DayNumber).ToString(CultureInfo.InvariantCulture), StyleIndex: style),
        (ColumnType.Boolean, bool flag) => new XlsxCell(row, at, XlsxCellType.Boolean, flag ? "1" : "0"),
        _ => throw new NotSupportedException($"The column '{column.Name}' holds a {value.GetType().Name}, which this export does not write."),
    };
}
