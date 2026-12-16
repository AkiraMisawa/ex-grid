#!/usr/bin/env bash
# Whether a version's Release Notes are cut in the working tree it is run in (ADR-0190): the commit holds
# docs/releases/<version>.md, its first line the version; no Change Note is left under
# docs/releases/unreleased/; and no other version's notes still read "Published: pending". A tag publishes
# all of its commit, so a Change Note left there would publish unsaid. Every refusal is said, as a
# workflow command GitHub shows on the run, not only the first; the exit code is 1 when any is.
#
#   tools/scripts/release-notes-cut.sh 0.6.0-rc.1
#
# release.yml runs it on the tag before CI's twenty minutes, and tag.yml on the commit it is asked to
# tag, before the tag is made (ADR-0670).
set -euo pipefail

if [[ $# -ne 1 || -z "$1" ]]; then
  echo "Usage: $0 <version>, as 0.6.0-rc.1" >&2
  exit 2
fi
VERSION=$1

refused=0
notes="docs/releases/$VERSION.md"
if [[ ! -f "$notes" ]]; then
  echo "::error::The tagged commit has no $notes. Cut the version first: gather the Change Notes into it under its headings, write its Highlights, delete the Change Notes, and write Published: pending (ADR-0190)."
  refused=1
else
  first=$(head -n 1 "$notes" | tr -d '\r')
  if [[ "$first" != "# $VERSION" ]]; then
    echo "::error file=$notes,line=1::$notes begins '$first', and a version's notes begin '# $VERSION' (ADR-0190)."
    refused=1
  fi
fi
while IFS= read -r note; do
  echo "::error file=$note,line=1::$note is a Change Note still waiting: the cut gathers every one into $notes and deletes it, since a tag publishes all of main (ADR-0190)."
  refused=1
done < <(find docs/releases/unreleased -type f -name '*.md' 2> /dev/null | sort)
for other in docs/releases/*.md; do
  [[ "$other" == "$notes" || "$other" == docs/releases/prerelease-note.md || "$other" == docs/releases/candidate-note.md ]] && continue
  line=$(tr -d '\r' < "$other" | grep -n -x -m 1 'Published: pending' | cut -d: -f1 || true)
  if [[ -n "$line" ]]; then
    echo "::error file=$other,line=$line::$other still reads Published: pending. The cut of $VERSION writes the UTC day nuget.org received that version (ADR-0190)."
    refused=1
  fi
done
exit "$refused"
