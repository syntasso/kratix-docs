#!/usr/bin/env bash
# Publish an independent history per site. Never check out or force-push the output branch.
set -euo pipefail

case "${1:-}" in
  kratix|ske) product=$1 ;;
  *) echo 'Expected kratix or ske' >&2; exit 1 ;;
esac
branch="preview-$product"
build="$PWD/sites/$product/build"
source_commit=$(git rev-parse HEAD)
for page in index.html promises/build/test-a-promise/index.html; do
  grep -q 'name="robots" content="noindex' "$build/$page" || {
    echo "Missing preview page or noindex marker in $page" >&2
    exit 1
  }
done

# Keep Git's worktree metadata outside nginx's public directory.
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
export GIT_INDEX_FILE="$temp/index"
git --work-tree="$build" add --force --all
tree=$(printf '040000 tree %s\tpublic\n' "$(git write-tree)" | git mktree)

# Two builds can finish out of order. Only fast-forward and retry against the
# winning commit, skipping a stale build if a newer source is already published.
for attempt in 1 2 3; do
  parents=()
  remote=$(git ls-remote --heads origin "refs/heads/$branch")
  if [[ -n "$remote" ]]; then
    git fetch --quiet --no-tags origin "refs/heads/$branch"
    previous=$(git rev-parse FETCH_HEAD)
    published=$(git show -s --format=%s "$previous")
    if [[ "$published" == "$source_commit" ]]; then
      echo "Already published $source_commit"
      exit 0
    fi
    if ! git merge-base --is-ancestor "$published" "$source_commit"; then
      echo "Source $source_commit does not advance $published. Leaving $branch unchanged."
      exit 0
    fi
    parents=(-p "$previous")
  fi
  commit=$(git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
    commit-tree "$tree" "${parents[@]}" -m "$source_commit")
  if git push origin "$commit:refs/heads/$branch"; then
    echo "Published $source_commit to $branch"
    exit 0
  fi
  echo "Push attempt $attempt failed" >&2
done
exit 1
