using ExGrid.Docs.Markdown;

// Writes the Docs Site as text into a folder of its files (ADR-0110): docs.yml runs it on the published
// site, and it can be run on samples/ExGrid.Docs/wwwroot to have the files beside a local run.
if (args.Length != 1)
{
    Console.Error.WriteLine("Usage: ExGrid.Docs.Markdown <folder of the site's files>");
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
