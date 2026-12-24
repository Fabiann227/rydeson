#!/usr/bin/env bash
# Release the RYDESON website on server-b (https://rydeson.tech).
#
#   deploy/server-b/website.sh release <version>  build the image from HEAD on the server, then run it
#   deploy/server-b/website.sh build <version>    build only; the live site is not touched
#   deploy/server-b/website.sh run <version>      run an image already on the server (also the rollback)
#   deploy/server-b/website.sh status             running container and the images kept
#
# Run it from a checkout of the commit to release; the image is built from the committed tree,
# never from uncommitted files. Settings (SSH_HOST, PUBLIC_CHECK, CURL_OPTIONS): common.sh.
# Procedure, smoke test and records: apps/website/docs/deployment.md.

source "$(dirname "$0")/common.sh"

NAME=rydeson-website
PORT=4321
SITE_URL=https://rydeson.tech
SOURCE_DIR=$REMOTE_ROOT/src/website
ENV_FILE=$REMOTE_ROOT/website.env
# Every workspace manifest must be present for the lockfile to resolve; only the website installs.
SHIPPED=(package.json package-lock.json .dockerignore apps/website apps/pos/package.json packages/design-tokens)

build() {
  local version=$1 commit
  cd "$(git rev-parse --show-toplevel)"
  require_committed "${SHIPPED[@]}"
  refuse_existing_image "$NAME:$version"
  commit=$(git rev-parse HEAD)
  echo "Sending the website source at ${commit:0:7} to $SSH_HOST:$SOURCE_DIR"
  send_source "$SOURCE_DIR" "${SHIPPED[@]}"
  ensure_builder
  echo "Building $NAME:$version with SITE_URL=$SITE_URL (several minutes on one vCPU)"
  build_image "$NAME:$version" "$SOURCE_DIR" apps/website/Dockerfile "build-website-$version.log" \
    --build-arg "SITE_URL=$SITE_URL" \
    --label "org.opencontainers.image.revision=$commit" \
    --label "org.opencontainers.image.version=$version"
  echo "Built $NAME:$version"
}

run() {
  local version=$1 previous
  require_image "$NAME:$version"
  previous=$(current_image "$NAME")
  echo "Replacing ${previous} with $NAME:$version"
  # The env file holds the inquiry delivery settings (names in apps/website/.env.example). It
  # lives on the server only, readable by root alone.
  remote "set -e
    if [ ! -f '$ENV_FILE' ]; then
      (umask 077; printf '%s\n' '# RYDESON website runtime settings. Root only; never copy into the repository.' \
        '# Variable names: apps/website/.env.example' > '$ENV_FILE')
    fi
    docker rm -f '$NAME' >/dev/null 2>&1 || true
    docker run -d --name '$NAME' --restart unless-stopped --init \
      --memory 384m --memory-swap 384m --cpus 1 --pids-limit 128 \
      --read-only --tmpfs /tmp:size=16m --cap-drop ALL --security-opt no-new-privileges:true \
      --log-driver json-file --log-opt max-size=10m --log-opt max-file=3 \
      --env-file '$ENV_FILE' \
      -p 127.0.0.1:$PORT:$PORT '$NAME:$version' >/dev/null"
  wait_healthy "$NAME" || die "the new container is not healthy. Roll back with: $0 run ${previous##*:}"
  if [ "$PUBLIC_CHECK" = 1 ]; then
    check_url "$SITE_URL/" 200 && check_url "$SITE_URL/id/" 200 &&
      check_url "$SITE_URL/projects/" 200 && check_url "$SITE_URL/no-such-page/" 404 ||
      die "public checks failed. Roll back with: $0 run ${previous##*:}"
  fi
  echo "Released $NAME:$version (previous: $previous)."
  echo "Finish with the smoke test in apps/website/docs/deployment.md before reporting it live."
}

status() {
  remote "docker ps -a --filter name=^$NAME\$ --format '{{.Names}}  {{.Image}}  {{.Status}}'
    docker images $NAME --format '{{.Repository}}:{{.Tag}}  {{.CreatedSince}}  {{.Size}}'"
}

case ${1:-} in
  release) check_version "${2:-}"; build "$2"; run "$2" ;;
  build) check_version "${2:-}"; build "$2" ;;
  run) check_version "${2:-}"; run "$2" ;;
  status) status ;;
  *) sed -n '2,11p' "$0" | sed 's/^# \{0,1\}//'; exit 2 ;;
esac
