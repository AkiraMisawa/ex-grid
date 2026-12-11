// The Upstream Watch's .NET trial (ADR-0530): the repository's tests and hosts moved onto a .NET above the one the
// packages target, as an application on that .NET takes them. The packages stay net10.0 (ADR-0022), which is the claim
// under trial: one target, loaded unchanged by every newer application. A Consumer's application on .NET 11 targets
// net11.0 and resolves Microsoft.AspNetCore.Components.* to 11, so that is what the tests and the hosts do here:
//
//     node tools/scripts/dotnet-trial.mjs plan
//         every .NET above global.json's that Microsoft still supports or previews, as JSON: its channel, its newest
//         SDK and runtime, and the target framework its applications name
//     node tools/scripts/dotnet-trial.mjs apply 11.0.101 11.0.1
//         global.json moved to that SDK; every project under dotnet/tests and dotnet/samples moved to that runtime's
//         target framework, its ASP.NET Core packages to that version, and the Blazor a test loads from packages to it too
//
// dotnet/src is never touched. What the release metadata or a project file does not say, or says in a form this does
// not read, refuses the run.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const workspace = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const RELEASES = 'https://builds.dotnet.microsoft.com/dotnet/release-metadata/releases-index.json';
const NUGET = 'https://api.nuget.org/v3-flatcontainer';
/** The Blazor packages bUnit brings to a component test, which the trial holds to the runtime's version. */
const BLAZOR_ROOT = 'Microsoft.AspNetCore.Components.Web';
const BLAZOR = [BLAZOR_ROOT, 'Microsoft.AspNetCore.Components.Authorization', 'Microsoft.AspNetCore.Components.WebAssembly', 'Microsoft.AspNetCore.Components.WebAssembly.Authentication'];

/** @param {string} url @returns {Promise<any>} */
async function read(url) {
    const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
    if (!response.ok) throw new Error(`${url} answered ${response.status}.`);
    return response.json();
}

/** A channel as two numbers, 11.0 as [11, 0]. @param {string} channel @returns {[number, number]} */
function channelOf(channel) {
    const match = /^(\d+)\.(\d+)$/.exec(channel);
    if (match === null) throw new Error(`'${channel}' is not a channel this reads, as 11.0.`);
    return [Number(match[1]), Number(match[2])];
}

/** The projects a trial moves: every one under dotnet/tests and dotnet/samples. @returns {string[]} */
function projects() {
    const found = [];
    for (const folder of ['dotnet/tests', 'dotnet/samples']) {
        for (const entry of fs.readdirSync(path.join(workspace, folder), { withFileTypes: true })) {
            if (!entry.isDirectory()) continue;
            for (const file of fs.readdirSync(path.join(workspace, folder, entry.name))) {
                if (file.endsWith('.csproj')) found.push(`${folder}/${entry.name}/${file}`);
            }
        }
    }
    if (found.length === 0) throw new Error('No project under dotnet/tests or dotnet/samples.');
    return found.toSorted((a, b) => (a < b ? -1 : 1));
}

/**
 * The text of every project a project builds with: itself, the projects it references and theirs. A reference
 * written with an MSBuild property is not followed, since nothing here can resolve it.
 * @param {string} file @returns {string[]}
 */
function closure(file) {
    /** @type {Map<string, string>} */
    const seen = new Map();
    const pending = [path.join(workspace, file)];
    for (let at = pending.pop(); at !== undefined; at = pending.pop()) {
        if (seen.has(at)) continue;
        const text = fs.readFileSync(at, 'utf8');
        seen.set(at, text);
        for (const found of text.matchAll(/<ProjectReference Include="([^"$]+)"/g)) {
            pending.push(path.resolve(path.dirname(at), found[1].replaceAll('\\', '/')));
        }
    }
    return [...seen.values()];
}

const [command, ...args] = process.argv.slice(2);

if (command === 'plan' && args.length === 0) {
    const global = JSON.parse(fs.readFileSync(path.join(workspace, 'dotnet/global.json'), 'utf8'));
    const ours = channelOf(String(global.sdk.version).split('.').slice(0, 2).join('.'));
    const index = (await read(RELEASES))['releases-index'];
    if (!Array.isArray(index)) throw new Error(`${RELEASES} is not a releases index: it has no 'releases-index'.`);
    const trials = [];
    for (const entry of index) {
        for (const key of ['channel-version', 'latest-sdk', 'latest-runtime', 'support-phase']) {
            if (typeof entry[key] !== 'string') throw new Error(`An entry of ${RELEASES} has no '${key}'.`);
        }
        const [major, minor] = channelOf(entry['channel-version']);
        if (major < ours[0] || (major === ours[0] && minor <= ours[1])) continue;
        if (entry['support-phase'] === 'eol') continue;
        trials.push({ channel: entry['channel-version'], sdk: entry['latest-sdk'], runtime: entry['latest-runtime'], framework: `net${major}.${minor}`, phase: entry['support-phase'] });
    }
    console.log(JSON.stringify(trials));
} else if (command === 'apply' && args.length === 2) {
    const [sdk, runtime] = args;
    const version = /^(\d+)\.(\d+)\.\d+(-[0-9A-Za-z.-]+)?$/;
    const match = version.exec(runtime);
    if (match === null || !version.test(sdk)) throw new Error(`'${sdk}' and '${runtime}' are not an SDK's and a runtime's versions.`);
    const framework = `net${match[1]}.${match[2]}`;

    // ASP.NET Core's packages carry the runtime's version. Read from nuget.org, never assumed.
    const listed = (await read(`${NUGET}/microsoft.aspnetcore.components.web/index.json`)).versions;
    if (!Array.isArray(listed) || !listed.includes(runtime)) throw new Error(`nuget.org lists no Microsoft.AspNetCore.Components.Web ${runtime}.`);

    const globalFile = path.join(workspace, 'dotnet/global.json');
    const global = JSON.parse(fs.readFileSync(globalFile, 'utf8'));
    global.sdk.version = sdk;
    if (sdk.includes('-')) global.sdk.allowPrerelease = true;
    fs.writeFileSync(globalFile, `${JSON.stringify(global, null, 2)}\n`);

    for (const file of projects()) {
        const at = path.join(workspace, file);
        let text = fs.readFileSync(at, 'utf8');
        const frameworks = [...text.matchAll(/<TargetFrameworks?>([^<]*)<\/TargetFrameworks?>/g)].map(found => found[1]);
        if (frameworks.length !== 1) throw new Error(`${file} names ${frameworks.length} target frameworks, where this reads one.`);
        // A source generator or an analyzer is loaded by the compiler, not by the application: it stays where it is.
        if (frameworks[0] === 'netstandard2.0') continue;
        if (frameworks[0] !== 'net10.0') throw new Error(`${file} targets '${frameworks[0]}', which this does not read.`);
        text = text.replace('<TargetFramework>net10.0</TargetFramework>', `<TargetFramework>${framework}</TargetFramework>`);
        text = text.replace(/(<PackageReference Include="Microsoft\.AspNetCore\.[^"]*" Version=")[^"]*"/g, `$1${runtime}"`);
        // A test that loads Blazor from packages would run one no application on that .NET does: bUnit asks for
        // the Blazor its own build for that framework was made against (a preview, for a bUnit older than the
        // framework), and ExGrid for ADR-0022's floor. A project's own reference wins over a package's, as CI's
        // mudblazor-range job pins MudBlazor. A test whose host takes ASP.NET Core as a framework loads the
        // runtime's, and is left alone.
        if (file.startsWith('dotnet/tests/')) {
            const reached = closure(file);
            const hosted = reached.some(project => project.includes('Sdk="Microsoft.NET.Sdk.Web"') || project.includes('<FrameworkReference Include="Microsoft.AspNetCore.App"'));
            const wanted = text.includes('<PackageReference Include="bunit"') ? BLAZOR : reached.some(project => project.includes(`<PackageReference Include="${BLAZOR_ROOT}"`)) ? [BLAZOR_ROOT] : [];
            const pins = hosted ? [] : wanted.filter(name => !text.includes(`Include="${name}"`)).map(name => `<PackageReference Include="${name}" Version="${runtime}" />`);
            if (pins.length > 0) text = text.replace(/<\/Project>\s*$/, `  <ItemGroup>${pins.join('')}</ItemGroup>\n</Project>\n`);
        }
        fs.writeFileSync(at, text);
        console.log(`${file}: ${framework}`);
    }
} else {
    throw new Error('Say plan, or apply <sdk> <runtime>.');
}
