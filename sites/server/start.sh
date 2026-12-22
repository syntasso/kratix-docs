#!/bin/sh
set -eu

# The LRE App runs one container. A failed fetch must leave the last checkout live.
git-sync --root=/tmp/sync --link=current --depth=1 --submodules=off \
  --max-failures=-1 --stale-worktree-timeout=2m &
sync_pid=$!
nginx -g 'daemon off;' &
nginx_pid=$!

# Let Kubernetes restart the container if either long-running process exits.
trap 'kill -TERM "$sync_pid" "$nginx_pid" 2>/dev/null || true' EXIT
trap 'exit 0' TERM INT QUIT
# Alpine's ash supports wait -n.
# shellcheck disable=SC3045
wait -n
exit 1
