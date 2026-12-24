#!/usr/bin/env bash
# Release Takar POS on server-b (https://pos.rydeson.tech). A release resets the demo data.
#
#   deploy/server-b/pos.sh release <version>  build the image from HEAD on the server, then run it
#   deploy/server-b/pos.sh build <version>    build only; the live demo is not touched
#   deploy/server-b/pos.sh run <version>      run an image already on the server (also the rollback)
#   deploy/server-b/pos.sh status             running container and the images kept
#
# Run it from a checkout of the commit to release; the image is built from the committed tree,
# never from uncommitted files. Run the app's checks first (apps/pos/docs/deployment.md, step 1).
# Settings (SSH_HOST, PUBLIC_CHECK, CURL_OPTIONS): common.sh.

source "$(dirname "$0")/common.sh"

NAME=rydeson-pos
PUBLIC_URL=https://pos.rydeson.tech
SOURCE_DIR=$REMOTE_ROOT/src/pos
COMPOSE_FILE=$REMOTE_ROOT/pos.compose.yaml
# Every workspace manifest must be present for the lockfile to resolve; only the POS installs.
SHIPPED=(package.json package-lock.json .dockerignore apps/pos apps/website/package.json packages/design-tokens)

build() {
  local version=$1 commit
  cd "$(git rev-parse --show-toplevel)"
  require_committed "${SHIPPED[@]}"
  refuse_existing_image "$NAME:$version"
  commit=$(git rev-parse HEAD)
  echo "Sending the POS source at ${commit:0:7} to $SSH_HOST:$SOURCE_DIR"
  send_source "$SOURCE_DIR" "${SHIPPED[@]}"
  ensure_builder
  echo "Building $NAME:$version (ten minutes or more on one vCPU)"
  build_image "$NAME:$version" "$SOURCE_DIR" apps/pos/Dockerfile "build-pos-$version.log" \
    --label "org.opencontainers.image.revision=$commit" \
    --label "org.opencontainers.image.version=$version"
  echo "Built $NAME:$version"
}

run() {
  local version=$1 previous
  cd "$(git rev-parse --show-toplevel)"
  require_committed apps/pos/compose.yaml
  require_image "$NAME:$version"
  previous=$(current_image "$NAME")
  echo "Replacing ${previous} with $NAME:$version"
  # The session secret is generated on the server on first use and never leaves it.
  remote "set -e; mkdir -p '$REMOTE_ROOT'
    if [ ! -f '$REMOTE_ROOT/pos.env' ]; then
      (umask 077; printf 'SESSION_SECRET=%s\n' \"\$(openssl rand -hex 32)\" > '$REMOTE_ROOT/pos.env')
    fi"
  git show HEAD:apps/pos/compose.yaml | remote "cat > '$COMPOSE_FILE'"
  remote "POS_VERSION='$version' docker compose -f '$COMPOSE_FILE' up -d --no-build"
  wait_healthy "$NAME" || die "the new container is not healthy. Roll back with: $0 run ${previous##*:}"
  if [ "$PUBLIC_CHECK" = 1 ]; then
    check_url "$PUBLIC_URL/masuk" 200 && check_url "$PUBLIC_URL/api/v1/health" 200 ||
      die "public checks failed. Roll back with: $0 run ${previous##*:}"
    # shellcheck disable=SC2086 # CURL_OPTIONS holds several words on purpose
    curl -s --max-time 20 $CURL_OPTIONS "$PUBLIC_URL/api/v1/health"
    echo
  fi
  echo "Released $NAME:$version (previous: $previous)."
  echo "Finish with the verification in apps/pos/docs/deployment.md before reporting it live."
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
