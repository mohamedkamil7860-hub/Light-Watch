import hmac
import os
import re
import secrets
from datetime import datetime, timedelta, timezone
from functools import wraps

from flask import Flask, jsonify, request, g
from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired

import database

app = Flask(__name__)

app.config["MAX_CONTENT_LENGTH"] = 32 * 1024
app.config["SECRET_KEY"] = os.environ.get("LIGHTWATCH_SIGNING_KEY", "")

OPERATOR_PASSWORD = os.environ.get("LIGHTWATCH_OPERATOR_PASSWORD", "")
TOKEN_MAX_AGE = 8 * 60 * 60

serializer = URLSafeTimedSerializer(
    app.config["SECRET_KEY"],
    salt="lightwatch-api-session-v1"
)

ZONES = {"North", "Central", "South"}
FAULTS = {"Not working", "Flickering", "Damaged fixture"}
PRIORITIES = {"High", "Medium", "Low"}
PRIORITY_HOURS = {"High": 4, "Medium": 24, "Low": 72}


def utc_now():
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace(
        "+00:00", "Z"
    )


def valid_timestamp(value):
    if not isinstance(value, str):
        return False
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return parsed.tzinfo is not None
    except ValueError:
        return False


def validate_report(data):
    if not isinstance(data, dict):
        raise ValueError("Invalid report data.")

    asset = data.get("asset")
    zone = data.get("zone")
    fault = data.get("fault")
    priority = data.get("priority")
    details = data.get("details")

    if not all(isinstance(v, str) for v in (asset, zone, fault, priority, details)):
        raise ValueError("All report fields are required.")

    asset = asset.strip().upper()
    details = details.strip()

    if not re.fullmatch(r"SL-\d{3,6}", asset):
        raise ValueError("Asset must use the format SL- followed by 3 to 6 digits.")
    if zone not in ZONES:
        raise ValueError("Invalid zone.")
    if fault not in FAULTS:
        raise ValueError("Invalid fault type.")
    if priority not in PRIORITIES:
        raise ValueError("Invalid priority.")
    if not 1 <= len(details) <= 120:
        raise ValueError("Details must contain 1 to 120 characters.")

    now = datetime.now(timezone.utc)
    created = now.isoformat(timespec="milliseconds").replace("+00:00", "Z")
    deadline = (
        now + timedelta(hours=PRIORITY_HOURS[priority])
    ).isoformat(timespec="milliseconds").replace("+00:00", "Z")

    return {
        "id": secrets.token_urlsafe(18),
        "asset": asset,
        "zone": zone,
        "fault": fault,
        "details": details,
        "priority": priority,
        "createdAt": created,
        "targetDeadline": deadline,
        "status": "open",
        "resolvedAt": None,
    }


def require_session(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        header = request.headers.get("Authorization", "")
        if not header.startswith("Bearer "):
            return jsonify(error="Authentication required."), 401

        token = header[7:].strip()
        try:
            payload = serializer.loads(token, max_age=TOKEN_MAX_AGE)
        except (BadSignature, SignatureExpired):
            return jsonify(error="Session expired or invalid."), 401

        if payload.get("role") != "operator":
            return jsonify(error="Invalid session."), 401

        return fn(*args, **kwargs)
    return wrapper


@app.before_request
def check_configuration():
    if request.path == "/api/health":
        return None
    if not app.config["SECRET_KEY"] or not OPERATOR_PASSWORD:
        return jsonify(error="API authentication is not configured."), 503


@app.get("/api/health")
def health():
    return jsonify(status="ok", service="lightwatch-api")


@app.post("/api/session")
def create_session():
    data = request.get_json(silent=True) or {}
    password = data.get("password")

    if not isinstance(password, str):
        return jsonify(error="Password is required."), 400

    if not hmac.compare_digest(password, OPERATOR_PASSWORD):
        return jsonify(error="Invalid credentials."), 401

    token = serializer.dumps({"role": "operator"})
    return jsonify(token=token, expiresIn=TOKEN_MAX_AGE)


@app.get("/api/reports")
@require_session
def get_reports():
    return jsonify(reports=database.list_records())


@app.post("/api/reports")
@require_session
def post_report():
    try:
        record = validate_report(request.get_json(silent=True))
        saved = database.create_record(record)
        return jsonify(report=saved), 201
    except ValueError as exc:
        return jsonify(error=str(exc)), 400
    except Exception:
        app.logger.exception("Unable to create report")
        return jsonify(error="Unable to create report."), 409


@app.post("/api/reports/<record_id>/resolve")
@require_session
def resolve_report(record_id):
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,100}", record_id):
        return jsonify(error="Invalid report ID."), 400

    resolved = database.resolve_record(record_id, utc_now())
    if resolved is None:
        return jsonify(error="Report not found or already resolved."), 404

    return jsonify(report=resolved)


database.initialize()


@app.post("/api/reports/import")
@require_session
def import_reports():
    data = request.get_json(silent=True)

    if not isinstance(data, list) or len(data) > 500:
        return jsonify(error="Expected a list of up to 500 reports."), 400

    fields = (
        "id", "asset", "zone", "fault", "details",
        "priority", "createdAt", "targetDeadline",
        "status", "resolvedAt"
    )

    clean = []
    seen_ids = set()
    seen_open_assets = set()

    try:
        for item in data:
            if not isinstance(item, dict):
                raise ValueError("Invalid report entry.")

            if not all(isinstance(item.get(k), str) and item[k].strip()
                       for k in ("id", "asset", "zone", "fault",
                                 "details", "createdAt", "status")):
                raise ValueError("Missing required report fields.")

            asset = item["asset"].strip().upper()
            if not re.fullmatch(r"SL-\d{3,6}", asset):
                raise ValueError("Invalid asset format.")

            if item["zone"] not in ZONES or item["fault"] not in FAULTS:
                raise ValueError("Invalid zone or fault type.")

            if item["status"] not in ("open", "resolved"):
                raise ValueError("Invalid report status.")

            if not valid_timestamp(item["createdAt"]):
                raise ValueError("Invalid creation timestamp.")

            priority = item.get("priority")
            if priority is not None and priority not in PRIORITIES:
                raise ValueError("Invalid priority.")

            deadline = item.get("targetDeadline")
            if deadline is not None and not valid_timestamp(deadline):
                raise ValueError("Invalid deadline.")

            resolved_at = item.get("resolvedAt")
            if item["status"] == "resolved":
                if not isinstance(resolved_at, str) or not valid_timestamp(resolved_at):
                    raise ValueError("Invalid resolution timestamp.")
            elif resolved_at is not None:
                raise ValueError("Open reports cannot have a resolution timestamp.")

            if len(item["details"].strip()) > 120:
                raise ValueError("Report details exceed 120 characters.")

            record = {key: item.get(key) for key in fields}
            record["asset"] = asset

            if record["id"] in seen_ids:
                raise ValueError("Duplicate report ID in import.")
            seen_ids.add(record["id"])

            if record["status"] == "open":
                if asset in seen_open_assets:
                    raise ValueError("Duplicate open asset in import.")
                seen_open_assets.add(asset)

            # Legacy V1 reports may not contain priority or deadline.
            record["priority"] = priority or "Not assigned"
            record["targetDeadline"] = deadline or "Not assigned"
            if not re.fullmatch(r"[A-Za-z0-9_-]{1,100}", record["id"]):
                raise ValueError("Invalid report ID.")
            if not 1 <= len(record["details"].strip()) <= 120:
                raise ValueError("Details must contain 1 to 120 characters.")
            clean.append(record)

        imported = database.import_records(clean)
        return jsonify(imported=imported), 201

    except ValueError as exc:
        return jsonify(error=str(exc)), 400
    except Exception:
        app.logger.exception("Report import failed")
        return jsonify(error="Import rejected. Check for existing reports or conflicts."), 409
