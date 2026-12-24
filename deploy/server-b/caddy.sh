#!/usr/bin/env bash
# Apply deploy/server-b/Caddyfile.rydeson to /etc/caddy/Caddyfile on server-b.
#
#   deploy/server-b/caddy.sh diff    show what would change; changes nothing
#   deploy/server-b/caddy.sh apply   back up, replace the RYDESON section, validate, reload
#
# Only the text from "# BEGIN RYDESON" to "# END RYDESON" is replaced. Every other line, the
# sea.rydeson.tech block included, must come out byte for byte the same, or nothing is changed.
# The file is applied as committed (HEAD), like the release scripts.

source "$(dirname "$0")/common.sh"

CADDYFILE=/etc/caddy/Caddyfile
CANDIDATE=/root/Caddyfile.rydeson-candidate
SNIPPET=deploy/server-b/Caddyfile.rydeson

# Writes the current file with the committed RYDESON section in place to $CANDIDATE on the server.
build_candidate() {
  cd "$(git rev-parse --show-toplevel)"
  require_committed "$SNIPPET"
  git show "HEAD:$SNIPPET" | remote "python3 -c '
import sys
begin, end = \"# BEGIN RYDESON\", \"# END RYDESON\"
section = sys.stdin.read()
current = open(\"$CADDYFILE\").read()
lines = current.splitlines(keepends=True)
starts = [i for i, l in enumerate(lines) if l.startswith(begin)]
ends = [i for i, l in enumerate(lines) if l.startswith(end)]
if len(starts) != 1 or len(ends) != 1 or ends[0] < starts[0]:
    sys.exit(\"expected one BEGIN RYDESON and one END RYDESON line, in that order\")
outside_before = \"\".join(lines[: starts[0]])
outside_after = \"\".join(lines[ends[0] + 1 :])
candidate = outside_before + section + outside_after
open(\"$CANDIDATE\", \"w\").write(candidate)
'"
}

show_diff() {
  remote "diff -u '$CADDYFILE' '$CANDIDATE'" || true
}

apply() {
  local stamp
  stamp=$(date -u +%Y%m%d%H%M%S)
  remote "set -e
    caddy validate --config '$CANDIDATE' --adapter caddyfile >/dev/null 2>&1 ||
      { caddy validate --config '$CANDIDATE' --adapter caddyfile 2>&1 | tail -5; exit 1; }
    cp -p '$CADDYFILE' '$CADDYFILE.bak-$stamp'
    cp '$CANDIDATE' '$CADDYFILE'
    caddy validate --config '$CADDYFILE' --adapter caddyfile >/dev/null 2>&1
    systemctl reload caddy
    systemctl is-active caddy
    rm -f '$CANDIDATE'
    echo 'Applied. Previous file: $CADDYFILE.bak-$stamp'"
}

case ${1:-} in
  diff) build_candidate; show_diff ;;
  apply) build_candidate; show_diff; apply ;;
  *) sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//'; exit 2 ;;
esac
