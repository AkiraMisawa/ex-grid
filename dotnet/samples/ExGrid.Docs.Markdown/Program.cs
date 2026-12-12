using ExGrid.Docs;
using ExGrid.Docs.Markdown;

// Writes the Docs Site as text into a folder of its files (ADR-0110): docs.yml runs it on the published
// site, and it can be run on samples/ExGrid.Docs/wwwroot to have the files beside a local run.
//
// With --bundle it writes the same text as the one file an MCP server carries (ADR-0540), and with
// --bundle-of the bundle of a folder of text that is already written, which is how the small site
// the servers' shared cases read (tests/cases/mcp) is bundled again after it changes.
if (args is ["--bundle-of", var written, var asOf, var bound, var bundled])
{
    var root = Path.GetFullPath(written);
    var read = DocsBundle.Written(root);
    await File.WriteAllTextAsync(bundled, DocsBundle.Write(read, DocsBuild.Site, asOf, int.Parse(bound, System.Globalization.CultureInfo.InvariantCulture)));
    Console.WriteLine($"The bundle of {read.Count} files of {root}, written to {bundled}.");
    return 0;
}
if (args is ["--bundle", var bundle])
{
    try
    {
        var site = await new SiteAsText().WriteAsync();
        var text = DocsBundle.Write(site, DocsBuild.Site, SiteAsText.AsOf);
        Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(bundle))!);
        await File.WriteAllTextAsync(bundle, text);
        Console.WriteLine($"The documentation of {SiteAsText.AsOf}, {System.Text.Encoding.UTF8.GetByteCount(text):N0} bytes, written to {bundle}.");
        return 0;
    }
    catch (InvalidOperationException e)
    {
        Console.Error.WriteLine(e.Message);
        return 1;
    }
}
if (args.Length != 1)
{
    Console.Error.WriteLine("Usage: ExGrid.Docs.Markdown <folder of the site's files> | --bundle <file> | --bundle-of <folder of text> <as of> <bound> <file>");
    return 2;
}

var folder = Path.GetFullPath(args[0]);
if (!File.Exists(Path.Combine(folder, "index.html")))
{
    Console.Error.WriteLine($"{folder} holds no index.html, so it is not the site's files: the text is written beside the site, and nowhere else.");
    return 2;
}

IReadOnlyList<TextFile> files;
try
{
    files = await new SiteAsText().WriteAsync();
}
catch (InvalidOperationException e)
{
    Console.Error.WriteLine(e.Message);
    return 1;
}
foreach (var file in files)
{
    var path = Path.Combine(folder, file.Path);
    Directory.CreateDirectory(Path.GetDirectoryName(path)!);
    await File.WriteAllTextAsync(path, file.Text);
}
Console.WriteLine($"{files.Count} files of text, {files.Sum(f => (long)System.Text.Encoding.UTF8.GetByteCount(f.Text)):N0} bytes, written to {folder}.");
return 0;
