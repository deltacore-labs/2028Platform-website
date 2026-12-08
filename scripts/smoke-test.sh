#!/usr/bin/env bash
# Smoke-Test gegen eine deployte Site.
# Aufruf: scripts/smoke-test.sh https://rom2028.deltacorelabs.de
set -uo pipefail

BASE="${1:?Usage: smoke-test.sh <base-url>}"
BASE="${BASE%/}"
fail=0
passed=0
EXPECTED_CHECKS=4

# check <pfad> <erwarteter-content-type-teilstring|""> [<body-regex>]
check() {
  local path="$1" want_ct="$2" body_re="${3:-}"
  local url="$BASE$path" attempt hdr body status ct ct_lc
  hdr="$(mktemp)"; body="$(mktemp)"
  # Nach einem Deploy kann die Propagation einen Moment dauern: bis zu 6 Versuche.
  for attempt in 1 2 3 4 5 6; do
    status="$(curl -sS -m 15 -o "$body" -D "$hdr" -w '%{http_code}' "$url" 2>/dev/null || true)"
    status="${status:-000}"
    ct="$(grep -i '^content-type:' "$hdr" | tail -1 | tr -d '\r' | cut -d' ' -f2- )"
    ct_lc="$(printf '%s' "$ct" | tr '[:upper:]' '[:lower:]')"
    if [ "$status" = "200" ] \
       && { [ -z "$want_ct" ] || [[ "$ct_lc" == *"$want_ct"* ]]; } \
       && { [ -z "$body_re" ] || grep -Eq "$body_re" "$body"; }; then
      echo "OK   $path (HTTP $status, $ct)"
      passed=$((passed + 1))
      rm -f "$hdr" "$body"; return 0
    fi
    sleep 5
  done
  echo "::error::FAIL $path -> HTTP $status, Content-Type '${ct:-}' (erwartet 200, '${want_ct:-beliebig}'${body_re:+, Body ~ $body_re})"
  fail=1; rm -f "$hdr" "$body"
}

check "/"                                      "text/html"        '<div id="root"'
check "/admin/overview"                        "text/html"        '<div id="root"'   # SPA-Fallback / Deep-Link
check "/.well-known/apple-app-site-association" "application/json" '"webcredentials"|"applinks"'
check "/.well-known/assetlinks.json"           "application/json" 'android_app'

# Hinweis (kein Fehler): Platzhalter-Fingerprint bedeutet, dass Android App Links nicht greifen.
if curl -sS -m 15 "$BASE/.well-known/assetlinks.json" | grep -q 'REPLACE_WITH_SHA256_CERT_FINGERPRINT'; then
  echo "::warning::assetlinks.json enthält noch den Platzhalter-Fingerprint - Android App Links funktionieren nicht."
fi

# Sicherheitsnetz: nur grün, wenn wirklich alle Checks gelaufen und bestanden sind.
if [ "$passed" -ne "$EXPECTED_CHECKS" ]; then
  echo "::error::Nur $passed von $EXPECTED_CHECKS Checks bestanden."
  exit 1
fi
exit $fail
