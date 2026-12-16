#!/usr/bin/env bash
# Puts pull requests that are ready on one branch, so CI judges them together once (ADR-0690).
#
#   tools/scripts/train.sh <branch> <pr> [<pr> ...]
#
# The branch starts at origin/main, and each pull request, in the order given, is merged into it with a
# merge commit of its own, titled as its squash would be: "<title> (#<number>)". A pull request is taken
# only if it is open, not a draft, and CI passed on its head as it stands: a train carries what each pull
# request was judged on, never a head nobody ran. A head whose run is red for a cause that is not its own
# (an upload that timed out, a job its diff cannot reach) is taken only when EXGRID_TRAIN_RED_NOT_ITS_OWN names
# its number, and the train's description then names the failing job and why. A stacked pull request is taken once the one beneath it is
# earlier in the same train, or already in main.
#
# The script pushes nothing and opens nothing, and changes one thing on GitHub: a stacked pull request's base
# becomes main, so that GitHub marks it merged when the train lands. It it stops at a conflict, which is resolved and committed in
# the train's own merge commit (`git commit --no-edit`, then run the script again with the numbers not yet
# merged), and it prints what is left to do. It needs `gh` with access to the repository, and git.
set -euo pipefail

if [ "$#" -lt 2 ]; then
  echo "usage: $0 <branch> <pr> [<pr> ...]" >&2
  exit 2
fi
branch=$1
shift
repo=${EXGRID_REPO:-AkiraMisawa/ex-grid}

case "${branch}" in
  claude/train-*) ;;
  *) echo "A train's branch is named claude/train-…, so CI knows it (ADR-0690): got ${branch}" >&2; exit 2 ;;
esac

git fetch --quiet origin main

# Every pull request is checked before anything is merged, so a refusal leaves no half-built branch.
declare -a heads titles
taken=()
retarget=()
for number in "$@"; do
  pr=$(gh api "repos/${repo}/pulls/${number}")
  state=$(jq -r .state <<<"${pr}")
  draft=$(jq -r .draft <<<"${pr}")
  base=$(jq -r .base.ref <<<"${pr}")
  head=$(jq -r .head.sha <<<"${pr}")
  title=$(jq -r .title <<<"${pr}")
  [ "${state}" = open ] || { echo "#${number} is ${state}" >&2; exit 1; }
  [ "${draft}" = false ] || { echo "#${number} is a draft: it is not ready" >&2; exit 1; }
  if [ "${base}" != main ]; then
    # Stacked: the pull request beneath it must be in this train before it, or already merged.
    below=$(gh api "repos/${repo}/pulls?state=all&head=${repo%%/*}:${base}" --jq '.[0].number // empty')
    if [ -z "${below}" ]; then
      echo "#${number} is based on ${base}, which no pull request carries" >&2; exit 1
    fi
    merged=$(gh api "repos/${repo}/pulls/${below}" --jq .merged)
    if [ "${merged}" != true ] && [[ " ${taken[*]} " != *" ${below} "* ]]; then
      echo "#${number} stands on #${below}, which is neither merged nor earlier in this train" >&2; exit 1
    fi
    # GitHub marks a pull request merged when its head reaches its own base, and refuses to retarget it to main
    # once main holds every commit: a stacked one whose base is left on the branch beneath it stays open after its
    # train (#647 on the first). Its base becomes main now, while that is still allowed; its head does not change.
    retarget+=("${number}")
  fi
  # CI on the head as it stands: the newest run of the CI workflow for that commit, finished and green.
  run=$(gh api "repos/${repo}/actions/runs?head_sha=${head}&per_page=100" \
    --jq '[.workflow_runs[] | select(.name == "CI" and .event == "pull_request")] | sort_by(.created_at) | last | "\(.status) \(.conclusion) \(.html_url)"')
  case "${run}" in
    "completed success "*) ;;
    *) if [[ " ${EXGRID_TRAIN_RED_NOT_ITS_OWN:-} " == *" ${number} "* ]]; then
        echo "#${number}: CI on its head ${head:0:8} is not green (${run:-never ran}), for a cause named not its own; the train's run judges it" >&2
      else
        echo "#${number}: CI on its head ${head:0:8} is not green: ${run:-it never ran}" >&2; exit 1
      fi ;;
  esac
  heads[${number}]=${head}
  titles[${number}]=${title}
  taken+=("${number}")
  echo "#${number} ready: ${title} (head ${head:0:8})"
done

for number in "${retarget[@]}"; do
  gh api -X PATCH "repos/${repo}/pulls/${number}" -f base=main --silent
  echo "#${number} now targets main"
done

if git rev-parse --verify --quiet "refs/heads/${branch}" >/dev/null; then
  git switch --quiet "${branch}"
  echo "Continuing ${branch}"
else
  git switch --quiet -c "${branch}" origin/main
  echo "Started ${branch} at origin/main $(git rev-parse --short origin/main)"
fi

for number in "${taken[@]}"; do
  head=${heads[${number}]}
  if git merge-base --is-ancestor "${head}" HEAD; then
    echo "#${number} is already in the train"
    continue
  fi
  git fetch --quiet origin "${head}"
  if ! git merge --no-ff --quiet -m "${titles[${number}]} (#${number})" "${head}"; then
    echo >&2
    echo "#${number} conflicts. Resolve it, 'git commit --no-edit', then run again with the rest." >&2
    exit 1
  fi
  echo "Merged #${number}"
done

list=$(printf '#%s, ' "${taken[@]}")
cat <<EOF

The train holds ${list%, }. What is left (ADR-0690):
  1. git push -u origin ${branch}
  2. Open its pull request against main, titled "Train: ${list%, }", every number in its body.
  3. When every job of its CI is green, merge it with a merge commit (merge_method=merge), never a squash:
     each pull request's head is then in main, and GitHub marks it merged.
  4. If it goes red, find the pull request that made it red, rebuild the train without it, and send it back.
EOF
