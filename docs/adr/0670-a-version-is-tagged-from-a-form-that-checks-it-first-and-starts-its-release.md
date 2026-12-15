# A version is tagged from a form that checks it first and starts its release

*Asked for by the user on 2026-12-15, in the project thread that released 0.5.0: the user wanted to tag a
version from a phone ("スマホからでもそれらのタグを打てるようになりたい"), was offered a workflow run by hand that
takes a version and tags it, and asked for it ("そのワークフロー欲しい"). How the tag starts its release, and
what the form checks, are this ADR's, put to the user in the pull request that adds it. Status:
**decided** once that pull request merges.*

This amends [ADR-0042](./0042-prereleases-ship-before-sign-off-and-only-a-stable-version-waits-for-it.md)
("How a version is published": what starts `release.yml`). It changes nothing that
[ADR-0205](./0205-0-1-0-is-grown-on-a-release-branch-rehearsed-by-release-candidates-and-signed-off-before-its-tag.md)
or [ADR-0208](./0208-a-question-to-excel-is-asked-when-its-feature-is-built-and-a-check-by-hand-is-repeated-only-when-its-code-changes.md)
asks of a tag: the same checks refuse the same tags.

## Context

A version is published by its `v*` tag, which the user makes: a session in a project thread cannot push
a tag, and its GitHub access refuses the API that makes one, whoever approves it (tried for
`v0.5.0-rc.1` on 2026-12-15). Until now a tag was made two ways: `git tag` and `git push` in a terminal,
or GitHub's release page, which makes the tag and a release with it (ADR-0042's note of 2026-09-25).
Away from a terminal only the page is left, and it checks nothing: a version without a suffix that is not
signed off, a commit off `main` or a typo in the version is refused by `release.yml` only after the tag
exists, and the tag then has to be found and deleted by hand.

Two facts of GitHub Actions decide the shape of what replaces it:

- **A tag a workflow makes with its own token starts no workflow by its push.** GitHub's documentation of
  `GITHUB_TOKEN`: events it triggers "will not create a new workflow run", with the exceptions that
  "`workflow_dispatch` and `repository_dispatch` events always create workflow runs".
- **Trusted Publishing names `release.yml`.** nuget.org's policy names the repository and the workflow
  file; npm's Trusted Publisher names them and the environment `npm`, and npm's documentation warns that a
  publish reached through `workflow_call` is checked against the calling workflow's name. A publish must
  therefore stay in a run whose own workflow is `release.yml`.

## Decision

### 1. A form on GitHub tags a version: `tag.yml`, "Tag a version"

`.github/workflows/tag.yml` runs by hand (`workflow_dispatch`) from GitHub's "Run workflow" form, which a
phone's browser shows as a desktop's does. It takes two fields:

- **the version**, as `0.6.0-rc.1` or `0.6.0`; a leading `v`, and spaces before or after it, are taken;
- **the commit**, as the release thread gives it: seven or more of its hex digits, or all forty. An
  abbreviation that names no single commit is refused, never guessed.

**The form asks for the commit, not "the tip of `main`".** A tag publishes, and what it publishes cannot be
taken back. A run tags only the commit it was given, however `main` has moved since that commit was looked
at: the gesture carries what it was taken against (the spine's sixth rule), as `git tag v… <sha>` does.

### 2. It checks, before any tag exists, what the tag's release will check

In a first job with read access only, at the commit asked for:

- the tag does not exist yet, and no branch carries its name;
- the commit's `release.yml` can be started by `workflow_dispatch` (section 4), so a commit from before
  this ADR is refused here rather than tagged and left without a release;
- `release.yml`'s admit job, as the same tool runs it on the tag: the version as SemVer writes it, the
  commit on `main` or a `release/*` branch (`ExGrid.Release admit`); the Release Notes cut
  (`tools/scripts/release-notes-cut.sh`, which `release.yml` now runs too); and for a release candidate and
  a version without a suffix, the stable path's checks, the sign-off among them (`ExGrid.Release gate`).

The release tool is the commit's own, checked out beside the workflow's: the one `release.yml` will run on
the tag. Every check runs once the two fields stand, so one run names every refusal. A version this
refuses is one its release would have refused after the tag was made; now nothing is made.

### 3. It makes the tag with its own token

A second job, with `contents: write` and `actions: write` and nothing else, runs only from the form and only
when the first passed. It makes a lightweight tag through the API, as `git tag` without `-a` does. GitHub
refuses a ref that exists, so a tag made by someone else since the check is never moved.

### 4. It starts `release.yml` on the tag

The same job then starts `release.yml` by `workflow_dispatch`, with the tag as its ref. That run is
`release.yml` at the tag's commit, with `GITHUB_REF` the tag, `GITHUB_REF_NAME` its name and `GITHUB_SHA`
its commit, as a push of the tag gives: the admit job, `ci.yml`'s long run, both publishes and the Docs
Site read the same values, and Trusted Publishing sees the run of `release.yml` itself. A tag made with the
workflow's token starts no run by its push, so the release runs once.

`release.yml` takes `workflow_dispatch` for this, and its first step refuses a run that is not on a `v*`
tag: run on a branch, the branch's name would be read as the tag's. Started by hand on a tag, it is that
tag's release run again, as a re-run is; nuget.org and npm never replace a version, and the publish jobs
already finish a publish that stopped halfway and refuse one that differs.

### 5. Nothing else changes

Pushing a tag and GitHub's release page still work, and the form is the third way. Who may tag is who may
already: running a workflow by hand asks the same write access a push of a tag does. Nothing needs to be
set up: no token, no GitHub App, no secret. The registries' policies are unchanged.

## Considered options

1. **The workflow's own token makes the tag and starts `release.yml` by dispatch** — taken. Nothing to set
   up or rotate, and the release is the same run a push makes.
2. **A personal access token, kept as a secret, pushes the tag**, so that the push starts `release.yml`. A
   long-lived secret that can write the repository, to be created, scoped and renewed by the user, to save
   one API call.
3. **A GitHub App's token pushes the tag.** The same effect without a person's token, at the cost of an
   App to create and install and two secrets. It would also tag a commit that changes a workflow file,
   which the workflow's own token may not (Consequences). Kept as the way out if that refusal is met
   often.
4. **`tag.yml` calls `release.yml` as a reusable workflow.** The run would be `tag.yml`'s, on `main`: npm's
   Trusted Publisher checks the calling workflow's name, nuget.org's policy names `release.yml`, and
   `docs.yml` refuses a call that is not on the tag.
5. **Only GitHub's release page, opened from the phone.** It works today, but checks nothing before the tag
   exists, and asks the tag, the target and the prerelease box to be typed and set by hand.

## Consequences

- **The first version tagged this way is the first cut after this ADR merges**, and should be a release
  candidate, watched: it is the first run of `release.yml` started by `workflow_dispatch`. `v0.5.0-rc.1`
  and `v0.5.0` are on commits from before it, which the form refuses (section 2).
- **GitHub may refuse the workflow's token a tag on a commit that itself changes a file under
  `.github/workflows/`** where no branch or tag names that commit yet (GitHub's changelog of 2023-11-02 says
  so for a release made through the API; others report it for tags). Then nothing is made, and the job
  says to tag that commit by a push or on the release page. A cut's merge commit holds the notes and
  seldom a workflow, and is `main`'s tip when it is tagged, so this is not expected on the usual path.
- GitHub's documentation of "Run workflow" covers the website; GitHub Mobile can start a workflow by hand
  (GitHub's changelog of 2024-07-30), and whether it shows a workflow's fields is not documented. The
  phone's browser, on github.com, is the route this ADR relies on.
- `release.yml`'s check that the notes are cut moves, unchanged, into `tools/scripts/release-notes-cut.sh`,
  which both workflows run.
- A pull request that changes `tag.yml` or that script runs the first job against the newest `v*` tag on
  `main`, which must pass and must be tagged where the job read it, so the checks are seen to work on a
  runner before a version depends on them (as ADR-0530's Upstream Watch runs on a change to itself).
- Nothing for the Docs Site and no Change Note: no Consumer sees how a version is tagged.
