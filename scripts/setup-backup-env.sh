#!/bin/bash
#
# Writes the off-host backup settings into .env, once, safely.
#
#   ./scripts/setup-backup-env.sh
#
# Asks for the Cloudflare R2 bucket, endpoint and API keys, makes the
# encryption passphrase (or keeps the one already set), and makes you confirm
# you have saved it before anything is written. Existing lines are replaced,
# missing ones added; the old .env is kept as .env.bak-<time>. Then it runs
# backup-database.sh --check. Steps and the why: docs/DATABASE_MIGRATION_RUNBOOK.md,
# "Nightly off-host backups".

set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${BACKUP_ENV_FILE:-$APP_DIR/.env}"
[ -f "$ENV_FILE" ] || { echo "No $ENV_FILE: run this from the app checkout on the server." >&2; exit 1; }

current() { # value of KEY in .env, without surrounding quotes
    awk -v k="$1" -F= '$1==k { sub(/^[^=]*=/, ""); gsub(/^"|"$/, ""); print; exit }' "$ENV_FILE"
}

ask() { # ask PROMPT DEFAULT [secret]
    local answer
    if [ "${3:-}" = secret ]; then read -r -s -p "$1: " answer; echo >&2; else read -r -p "$1${2:+ [$2]}: " answer; fi
    printf '%s' "${answer:-$2}"
}

echo "Cloudflare R2 backup settings for $ENV_FILE"
echo

BUCKET="$(ask 'Bucket name' "$(current BACKUP_S3_BUCKET || true)")"
BUCKET="${BUCKET:-therapysts-backups}"
ENDPOINT="$(ask 'S3 API endpoint (https://<account-id>.r2.cloudflarestorage.com)' "$(current BACKUP_S3_ENDPOINT || true)")"
ENDPOINT="${ENDPOINT%/}"
# The account endpoint only: the script adds the bucket itself.
ENDPOINT="${ENDPOINT%/$BUCKET}"
case "$ENDPOINT" in
    https://*.r2.cloudflarestorage.com) ;;
    *) echo "That does not look like an R2 endpoint (https://<account-id>.r2.cloudflarestorage.com)." >&2; exit 1 ;;
esac
KEY_ID="$(ask 'R2 Access Key ID' "$(current AWS_ACCESS_KEY_ID || true)")"
SECRET="$(ask 'R2 Secret Access Key (hidden; Enter keeps the current one)' "$(current AWS_SECRET_ACCESS_KEY || true)" secret)"
[ -n "$KEY_ID" ] && [ -n "$SECRET" ] || { echo "The access key ID and secret are both needed." >&2; exit 1; }

PASSPHRASE="$(current BACKUP_ENCRYPTION_PASSPHRASE || true)"
if [ -n "$PASSPHRASE" ]; then
    # A new one would leave every earlier backup readable only with the old one.
    echo
    echo "An encryption passphrase is already set; keeping it."
else
    PASSPHRASE="$(openssl rand -base64 48 | tr -d '\n')"
    echo
    echo "Your backup encryption passphrase (shown once):"
    echo
    echo "    $PASSPHRASE"
    echo
    echo "Save it in your password manager now. Without it no backup can ever be opened."
    confirm="$(ask 'Type SAVED once it is saved' '')"
    [ "$confirm" = SAVED ] || { echo "Nothing written." >&2; exit 1; }
fi

BACKUP="$ENV_FILE.bak-$(date +%Y%m%d-%H%M%S)"
cp -p "$ENV_FILE" "$BACKUP"
chmod 600 "$BACKUP"

# Replace each key's line, or add it. Values go through the environment, so a
# secret with / + = or & in it is written exactly as given.
TMP="$(mktemp "$ENV_FILE.XXXXXX")"
S_BUCKET="$BUCKET" S_ENDPOINT="$ENDPOINT" S_KEY_ID="$KEY_ID" S_SECRET="$SECRET" S_PASS="$PASSPHRASE" awk -F= '
    BEGIN {
        v["BACKUP_S3_BUCKET"] = ENVIRON["S_BUCKET"]; v["BACKUP_S3_ENDPOINT"] = ENVIRON["S_ENDPOINT"]
        v["AWS_ACCESS_KEY_ID"] = ENVIRON["S_KEY_ID"]; v["AWS_SECRET_ACCESS_KEY"] = ENVIRON["S_SECRET"]
        v["BACKUP_ENCRYPTION_PASSPHRASE"] = ENVIRON["S_PASS"]
    }
    ($1 in v) && !($1 in done) { print $1 "=" v[$1]; done[$1] = 1; next }
    ($1 in v) { next }   # a duplicate line for the same key
    { print }
    END {
        n = split("BACKUP_S3_BUCKET BACKUP_S3_ENDPOINT AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY BACKUP_ENCRYPTION_PASSPHRASE", order, " ")
        for (i = 1; i <= n; i++) if (!(order[i] in done)) print order[i] "=" v[order[i]]
    }' "$ENV_FILE" > "$TMP"
chmod 600 "$TMP"
# Keep the owner (the app user), even when run as root.
chown --reference="$ENV_FILE" "$TMP" 2>/dev/null || true
mv "$TMP" "$ENV_FILE"

echo
echo "Written to $ENV_FILE (previous copy: $BACKUP)."
echo
"$APP_DIR/scripts/backup-database.sh" --check
