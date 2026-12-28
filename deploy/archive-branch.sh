#!/usr/bin/env bash
set -euo pipefail
# No force pushes. A failed network read cannot initialize a replacement archive.
branch=swd-data
directory=.swd-archive
case "${1:-}" in
  open)
    remote=$(git ls-remote --heads origin "refs/heads/$branch")
    if [[ -n "$remote" ]]; then
      git fetch --no-tags --depth=1 origin "refs/heads/$branch"
      git worktree add --detach "$directory" FETCH_HEAD
      test -s "$directory/swd/v1/catalog.json"
      test -d "$directory/issues"
    else
      git worktree add --orphan -b "$branch" "$directory"
    fi
    ;;
  save)
    cd "$directory"
    git add -- swd/v1/catalog.json swd/v1/grids issues
    if ! git diff --cached --quiet; then
      git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' commit -m "SWD verified archive check $(TZ=Asia/Karachi date '+%F %R PKT')"
      git push origin "HEAD:refs/heads/$branch"
    fi
    ;;
  *) exit 2 ;;
esac
