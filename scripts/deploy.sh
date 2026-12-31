
#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

# Required deployment configuration
: "${STORAGE_ACCOUNT:?Storage account name is required}"
: "${CONTAINER_NAME:?Blob container name is required}"
: "${ZIP_BLOB_NAME:?Application ZIP blob name is required}"
: "${SHA_BLOB_NAME:?SHA256 blob name is required}"
: "${EXPECTED_COMMIT:?Expected full Git commit SHA is required}"
: "${EXPECTED_VERSION:?Expected application version is required}"

if [[ "$EUID" -ne 0 ]]; then
    echo "ERROR: Run this deployment script as root."
    exit 1
fi

if [[ ! "$EXPECTED_COMMIT" =~ ^[0-9a-fA-F]{40}$ ]]; then
    echo "ERROR: EXPECTED_COMMIT must be a full 40-character SHA."
    exit 1
fi

BUILD_ID="${BUILD_ID:-manual}"
RELEASE_ID="${RELEASE_ID:-${EXPECTED_COMMIT:0:12}-${BUILD_ID}}"
MANAGED_IDENTITY_CLIENT_ID="${MANAGED_IDENTITY_CLIENT_ID:-}"

if [[ ! "$RELEASE_ID" =~ ^[a-zA-Z0-9._-]+$ ]]; then
    echo "ERROR: Invalid release ID."
    exit 1
fi

APP_ROOT="/var/www/lightwatch"
RELEASES_ROOT="$APP_ROOT/releases"
CURRENT_LINK="$APP_ROOT/current"
PREVIOUS_LINK="$APP_ROOT/previous"
BASE_URL="${BASE_URL:-https://127.0.0.1}"
LOG_FILE="/var/log/lightwatch-deployments.log"

for command in az curl python3 unzip sha256sum systemctl nginx; do
    command -v "$command" >/dev/null 2>&1 || {
        echo "ERROR: Required command missing: $command"
        exit 1
    }
done

install -d -m 0755 "$RELEASES_ROOT"
touch "$LOG_FILE"
chmod 0640 "$LOG_FILE"

WORK_DIR="$(mktemp -d /tmp/lightwatch-deploy.XXXXXX)"
STAGING_DIR=""
RELEASE_DIR="$RELEASES_ROOT/$RELEASE_ID"
ZIP_PATH="$WORK_DIR/application.zip"
SHA_PATH="$WORK_DIR/application.zip.sha256"

PREVIOUS_TARGET="$(readlink -f "$CURRENT_LINK" 2>/dev/null || true)"
SWITCHED=0
SUCCESS=0
STATUS="FAILED"

write_log() {
    local result="$1"
    local previous="$2"
    local current="$3"

    printf '%s build=%s commit=%s status=%s previous=%s current=%s\n' \
        "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
        "$BUILD_ID" "$EXPECTED_COMMIT" "$result" \
        "${previous:-none}" "$current" >> "$LOG_FILE"
}

cleanup() {
    local exit_code=$?

    trap - EXIT

    if [[ "$exit_code" -ne 0 ]]; then
        if [[ "$SWITCHED" -eq 1 && "$SUCCESS" -eq 0 ]]; then
            if [[ -n "$PREVIOUS_TARGET" && -d "$PREVIOUS_TARGET" ]]; then
                local rollback_link="$APP_ROOT/.current.rollback.$$"

                if ln -s "$PREVIOUS_TARGET" "$rollback_link" &&
                   mv -Tf "$rollback_link" "$CURRENT_LINK"; then
                    STATUS="ROLLED_BACK"
                else
                    rm -f "$rollback_link"
                    STATUS="ROLLBACK_FAILED"
                fi
            else
                rm -f "$CURRENT_LINK"
                STATUS="NO_PREVIOUS_RELEASE"
            fi
        fi

        write_log "$STATUS" "$PREVIOUS_TARGET" "$RELEASE_DIR" || true
    fi

    [[ -n "$STAGING_DIR" && -d "$STAGING_DIR" ]] &&
        rm -rf -- "$STAGING_DIR" || true

    rm -rf -- "$WORK_DIR" || true
    exit "$exit_code"
}

trap cleanup EXIT

echo "Starting LightWatch deployment: $RELEASE_ID"

if [[ -e "$RELEASE_DIR" ]]; then
    echo "ERROR: Release already exists: $RELEASE_ID"
    echo "Use a unique RELEASE_ID for each deployment run."
    exit 1
fi

# Authenticate through the VM managed identity.
if [[ -n "$MANAGED_IDENTITY_CLIENT_ID" ]]; then
    az login --identity \
        --client-id "$MANAGED_IDENTITY_CLIENT_ID" \
        --allow-no-subscriptions \
        --output none
else
    az login --identity \
        --allow-no-subscriptions \
        --output none
fi

# Download the private deployment artifact.
az storage blob download \
    --account-name "$STORAGE_ACCOUNT" \
    --container-name "$CONTAINER_NAME" \
    --name "$ZIP_BLOB_NAME" \
    --file "$ZIP_PATH" \
    --auth-mode login \
    --overwrite true \
    --only-show-errors \
    --output none

az storage blob download \
    --account-name "$STORAGE_ACCOUNT" \
    --container-name "$CONTAINER_NAME" \
    --name "$SHA_BLOB_NAME" \
    --file "$SHA_PATH" \
    --auth-mode login \
    --overwrite true \
    --only-show-errors \
    --output none

# Verify the SHA256 digest independently of the checksum filename path.
EXPECTED_SHA="$(awk 'NF {print $1; exit}' "$SHA_PATH")"
ACTUAL_SHA="$(sha256sum "$ZIP_PATH" | awk '{print $1}')"

if [[ ! "$EXPECTED_SHA" =~ ^[a-fA-F0-9]{64}$ ]]; then
    echo "ERROR: Invalid checksum file."
    exit 1
fi

if [[ "$EXPECTED_SHA" != "$ACTUAL_SHA" ]]; then
    echo "ERROR: SHA256 verification failed."
    exit 1
fi

echo "SHA256 verification passed."

# Test archive integrity.
unzip -tq "$ZIP_PATH"

# Extract safely into a temporary staging directory.
STAGING_DIR="$(mktemp -d "$RELEASES_ROOT/.staging-${RELEASE_ID}.XXXXXX")"

python3 - "$ZIP_PATH" "$STAGING_DIR" <<'PY'
import stat
import sys
import zipfile
from pathlib import PurePosixPath

archive_path, destination = sys.argv[1:3]

with zipfile.ZipFile(archive_path) as archive:
    for entry in archive.infolist():
        path = PurePosixPath(entry.filename)
        mode = (entry.external_attr >> 16) & 0o170000

        if path.is_absolute() or ".." in path.parts:
            raise SystemExit(f"Unsafe archive path: {entry.filename}")

        if "\\" in entry.filename or "\x00" in entry.filename:
            raise SystemExit(f"Invalid archive path: {entry.filename}")

        if mode == stat.S_IFLNK:
            raise SystemExit(f"Symbolic links are not permitted: {entry.filename}")

    archive.extractall(destination)
PY

# Verify required application files.
for file in index.html app.js logic.js styles.css version.json health.json; do
    test -s "$STAGING_DIR/$file" || {
        echo "ERROR: Missing application file: $file"
        exit 1
    }
done

# Verify packaged version, commit and health information.
python3 - \
    "$STAGING_DIR/version.json" \
    "$STAGING_DIR/health.json" \
    "$EXPECTED_COMMIT" \
    "$EXPECTED_VERSION" <<'PY'
import json
import sys

version_file, health_file, expected_commit, expected_version = sys.argv[1:]

with open(version_file) as f:
    version = json.load(f)

with open(health_file) as f:
    health = json.load(f)

assert version.get("version") == expected_version, "Version mismatch"
assert version.get("commit") == expected_commit, "Commit mismatch"
assert health.get("status") == "ok", "Health status is not OK"
assert health.get("service") == "lightwatch", "Unexpected service"

print("Package metadata verification passed.")
PY

# Give Nginx read access to static release files.
find "$STAGING_DIR" -type d -exec chmod 0755 {} +
find "$STAGING_DIR" -type f -exec chmod 0644 {} +

# Promote the validated staging directory to a release.
mv "$STAGING_DIR" "$RELEASE_DIR"
STAGING_DIR=""

# Check Nginx before switching the active release.
nginx -t
systemctl is-active --quiet nginx

# Atomically switch the current release symlink.
NEXT_LINK="$APP_ROOT/.current.next.$$"
ln -s "$RELEASE_DIR" "$NEXT_LINK"
mv -Tf "$NEXT_LINK" "$CURRENT_LINK"
SWITCHED=1

# Verify HTTP responses and deployed application metadata.
curl -kfsS "$BASE_URL/health.json" \
    -o "$WORK_DIR/live-health.json"

curl -kfsS "$BASE_URL/version.json" \
    -o "$WORK_DIR/live-version.json"

for asset in index.html app.js logic.js styles.css; do
    curl -kfsS -o /dev/null "$BASE_URL/$asset"
done

python3 - \
    "$WORK_DIR/live-health.json" \
    "$WORK_DIR/live-version.json" \
    "$EXPECTED_COMMIT" \
    "$EXPECTED_VERSION" <<'PY'
import json
import sys

health_file, version_file, expected_commit, expected_version = sys.argv[1:]

with open(health_file) as f:
    health = json.load(f)

with open(version_file) as f:
    version = json.load(f)

assert health.get("status") == "ok"
assert health.get("service") == "lightwatch"
assert version.get("version") == expected_version
assert version.get("commit") == expected_commit

print("Live HTTP health and version checks passed.")
PY

# Preserve the last-known-good release reference.
if [[ -n "$PREVIOUS_TARGET" && -d "$PREVIOUS_TARGET" ]]; then
    NEXT_PREVIOUS="$APP_ROOT/.previous.next.$$"
    ln -s "$PREVIOUS_TARGET" "$NEXT_PREVIOUS"
    mv -Tf "$NEXT_PREVIOUS" "$PREVIOUS_LINK"
fi

SUCCESS=1
STATUS="SUCCESS"

write_log "$STATUS" "$PREVIOUS_TARGET" "$RELEASE_DIR"

echo "LightWatch deployment completed successfully."
echo "Release: $RELEASE_ID"
echo "Commit:  $EXPECTED_COMMIT"
