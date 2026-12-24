# Shared helpers for the server-b deploy scripts (website.sh, pos.sh). Sourced, not run.
# Server, ports and records: docs/deployment/README.md.

set -euo pipefail

SSH_HOST=${SSH_HOST:-server-b}
REMOTE_ROOT=/opt/rydeson
# Set PUBLIC_CHECK=0 to skip the checks against the public URL (before DNS or Caddy exist).
PUBLIC_CHECK=${PUBLIC_CHECK:-1}
# Extra curl options for those checks. When this machine's resolver does not answer for the
# domain yet, CURL_OPTIONS='--doh-url https://1.1.1.1/dns-query' resolves through Cloudflare.
CURL_OPTIONS=${CURL_OPTIONS:-}

die() {
  printf 'error: %b\n' "$*" >&2
  exit 1
}

remote() {
  ssh -o BatchMode=yes -o ConnectTimeout=20 "$SSH_HOST" "$@"
}

check_version() {
  [[ $1 =~ ^[0-9]+\.[0-9]+\.[0-9]+([.-][0-9A-Za-z.]+)?$ ]] || die "version must look like 1.2.3, got '$1'"
}

# The image is built from the commit (git archive), so an uncommitted edit would be left out
# without any warning. Refuse instead. An app's docs/ and README do not reach the image.
require_committed() {
  local dirty
  dirty=$(git status --porcelain -- "$@" ':(exclude)apps/*/docs/**' ':(exclude)apps/*/README.md')
  [ -z "$dirty" ] || die "uncommitted changes in files this release ships:\n$dirty\nCommit them first: the image is built from HEAD."
}

# Replace the build directory on the server with the committed tree. Starting from an empty
# directory matters: tar never deletes files a release removed, and a stale file still builds.
send_source() {
  local destination=$1
  shift
  git archive --format=tar HEAD -- "$@" | gzip -c |
    remote "rm -rf '$destination' && mkdir -p '$destination' && tar -xzf - -C '$destination'"
}

# A BuildKit container capped at 2 GB and given a low CPU weight, so a build on the one-vCPU
# server cannot starve br_cars_api, Caddy or the running apps.
ensure_builder() {
  remote 'docker buildx inspect rydeson-capped >/dev/null 2>&1 || docker buildx create \
    --name rydeson-capped --driver docker-container \
    --driver-opt memory=2g,memory-swap=2g,cpu-shares=256 >/dev/null'
}

# build_image <image:tag> <source dir on the server> <dockerfile> <log file name> [buildx arguments...]
build_image() {
  local image=$1 source_dir=$2 dockerfile=$3 log="$REMOTE_ROOT/$4"
  shift 4
  remote "cd '$source_dir' && nice -n 10 docker buildx build --builder rydeson-capped --load \
    -f '$dockerfile' $* -t '$image' . > '$log' 2>&1" || {
    remote "tail -40 '$log'" >&2 || true
    die "build of $image failed; full log on $SSH_HOST at $log"
  }
  # Nothing needs the builder between releases; its layer cache stays in its volume.
  remote 'docker stop buildx_buildkit_rydeson-capped0 >/dev/null 2>&1 || true'
}

require_image() {
  remote "docker image inspect '$1' >/dev/null 2>&1" || die "no image $1 on $SSH_HOST"
}

refuse_existing_image() {
  if remote "docker image inspect '$1' >/dev/null 2>&1"; then
    die "$1 already exists on $SSH_HOST. Choose a new version, or start it with: $0 run ${1##*:}"
  fi
}

current_image() {
  local image
  image=$(remote "docker inspect -f '{{.Config.Image}}' '$1' 2>/dev/null") || image=
  echo "${image:-none}"
}

wait_healthy() {
  local container=$1
  remote "for attempt in \$(seq 1 40); do
      status=\$(docker inspect -f '{{.State.Health.Status}}' '$container' 2>/dev/null || echo missing)
      case \$status in
        healthy) echo '$container is healthy'; exit 0 ;;
        unhealthy) break ;;
      esac
      sleep 3
    done
    echo \"$container is not healthy (last status: \$status). Last log lines:\" >&2
    docker logs --tail 30 '$container' >&2
    exit 1"
}

# check_url <url> <expected status>
check_url() {
  local code
  # shellcheck disable=SC2086 # CURL_OPTIONS holds several words on purpose
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 $CURL_OPTIONS "$1" || true)
  if [ "$code" = "$2" ]; then
    echo "ok    $code  $1"
  else
    echo "FAIL  $code (expected $2)  $1" >&2
    return 1
  fi
}
