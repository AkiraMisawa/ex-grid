using System.Globalization;
using ExPivot.Engine;
using ExPivot.Xlsx;

namespace ExGrid.Docs.Examples.Pivot;

// A report written where no component runs: an endpoint, a scheduled job.
public static class ReportXlsxOnServer
{
    // The layout is the JSON you stored as the user's setting; the stream is a response's body or a file.
    public static async Task<PivotXlsxResult> WriteAsync(PivotSource source, string layoutJson, Stream stream, CancellationToken cancellationToken)
    {
        await using var reports = PivotReportSource.From(source);
        return await PivotReportXlsxWriter.WriteAsync(reports, PivotLayoutJson.Read(layoutJson), stream, new PivotXlsxOptions
        {
            SheetName = "Sales",
            // A server has no browser's language: name the culture the report's labels and formats are laid out under.
            Settings = PivotReportSettings.From(new PivotOptions { Culture = CultureInfo.GetCultureInfo("en-GB") }),
        }, cancellationToken);
    }
}
