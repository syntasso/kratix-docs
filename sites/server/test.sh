#!/usr/bin/env bash
# Exercise publication and the actual image against a disposable, credential-free Git remote.
set -euo pipefail
image=$1
product=$2
publish="$PWD/sites/publish-preview.sh"
work=$(mktemp -d)
cleanup() {
  if [[ -n "${server:-}" ]]; then
    if [[ $1 != 0 ]]; then docker logs --tail 120 "$server"; fi
    docker rm -f "$server" >/dev/null
  fi
  rm -rf "$work"
}
trap 'cleanup $?' EXIT

mkdir "$work/fixture"
git init -q --bare "$work/fixture/remote.git"
git init -q -b main "$work/source"
cd "$work/source"
git remote add origin "$work/fixture/remote.git"
git config user.name 'Preview test'
git config user.email 'preview@example.org'
git config core.hooksPath /dev/null
topic=promises/build/test-a-promise
build="sites/$product/build"
mkdir -p "$build/$topic"

publish_page() {
  git commit -q --allow-empty -m "$1"
  echo "<meta name=\"robots\" content=\"noindex\">$1" > "$build/index.html"
  cp "$build/index.html" "$build/$topic/index.html"
  "$publish" "$product"
}
wait_for_page() {
  for _ in {1..40}; do
    if curl -s "$url/$topic/" | grep -q "$1"; then return; fi
    sleep 0.5
  done
  echo "Did not see $1 at $url" >&2
  exit 1
}

publish_page first
first=$(git rev-parse HEAD)
server=$(docker run -d -p 127.0.0.1::8080 \
  -v "$work/fixture:/fixture:ro" \
  -e GIT_CONFIG_COUNT=1 -e GIT_CONFIG_KEY_0=safe.directory -e GIT_CONFIG_VALUE_0=/fixture/remote.git \
  -e GITSYNC_REPO=file:///fixture/remote.git -e GITSYNC_PERIOD=1s "$image")
url="http://127.0.0.1:$(docker port "$server" 8080/tcp | head -1 | cut -d: -f2)"
wait_for_page first
[[ $(curl -s -o /dev/null -w '%{http_code}' "$url/.git/HEAD") == 404 ]]

mv "$work/fixture/remote.git" "$work/fixture/offline.git"
sleep 3
docker logs "$server" > "$work/sync.log" 2>&1
grep -q 'error syncing repo, will retry' "$work/sync.log"
curl -fsS "$url/" | grep -q first
mv "$work/fixture/offline.git" "$work/fixture/remote.git"
publish_page second
wait_for_page second

# A late completion of the first build must not undo the second.
git checkout -q "$first"
"$publish" "$product"
[[ $(git --git-dir="$work/fixture/remote.git" log -1 --format=%s "preview-$product") == "$(git rev-parse main)" ]]
echo "Verified $product publication, outage, recovery and stale build handling"
