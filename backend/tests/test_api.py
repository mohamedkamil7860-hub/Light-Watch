import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import os
import tempfile
import unittest

import app as api
import database


class LightWatchAPITests(unittest.TestCase):

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        database.DB_PATH = Path(self.temp.name) / "test.db"

        api.app.config["TESTING"] = True
        api.app.config["SECRET_KEY"] = "test-signing-key"
        api.OPERATOR_PASSWORD = "test-password"

        database.initialize()
        self.client = api.app.test_client()

        response = self.client.post(
            "/api/session",
            json={"password": "test-password"}
        )
        self.assertEqual(response.status_code, 200)
        self.token = response.get_json()["token"]

        self.headers = {"Authorization": "Bearer " + self.token}

    def tearDown(self):
        self.temp.cleanup()

    def report_data(self, asset="SL-123"):
        return {
            "asset": asset,
            "zone": "North",
            "fault": "Flickering",
            "priority": "High",
            "details": "Automated backend test"
        }

    def test_health(self):
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)

    def test_authentication_required(self):
        response = self.client.get("/api/reports")
        self.assertEqual(response.status_code, 401)

    def test_create_and_retrieve_report(self):
        response = self.client.post(
            "/api/reports",
            json=self.report_data(),
            headers=self.headers
        )
        self.assertEqual(response.status_code, 201)

        records = self.client.get(
            "/api/reports",
            headers=self.headers
        ).get_json()["reports"]

        self.assertEqual(len(records), 1)
        self.assertEqual(records[0]["asset"], "SL-123")

    def test_duplicate_open_asset_rejected(self):
        first = self.client.post(
            "/api/reports",
            json=self.report_data(),
            headers=self.headers
        )
        second = self.client.post(
            "/api/reports",
            json=self.report_data(),
            headers=self.headers
        )

        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 409)

    def test_invalid_asset_rejected(self):
        response = self.client.post(
            "/api/reports",
            json=self.report_data("INVALID"),
            headers=self.headers
        )
        self.assertEqual(response.status_code, 400)

    def test_invalid_priority_rejected(self):
        data = self.report_data()
        data["priority"] = "Urgent"

        response = self.client.post(
            "/api/reports",
            json=data,
            headers=self.headers
        )
        self.assertEqual(response.status_code, 400)

    def test_resolve_report(self):
        created = self.client.post(
            "/api/reports",
            json=self.report_data(),
            headers=self.headers
        )
        record_id = created.get_json()["report"]["id"]

        resolved = self.client.post(
            "/api/reports/" + record_id + "/resolve",
            json={},
            headers=self.headers
        )

        self.assertEqual(resolved.status_code, 200)
        self.assertEqual(
            resolved.get_json()["report"]["status"],
            "resolved"
        )

    def test_invalid_password(self):
        response = self.client.post(
            "/api/session",
            json={"password": "wrong-password"}
        )
        self.assertEqual(response.status_code, 401)


    def test_import_legacy_report(self):
        legacy = {
            "id": "legacy-001", "asset": "SL-456",
            "zone": "South", "fault": "Not working",
            "details": "Imported legacy report",
            "createdAt": "2026-01-01T10:00:00.000Z",
            "status": "open"
        }
        response = self.client.post(
            "/api/reports/import", json=[legacy], headers=self.headers
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.get_json()["imported"], 1)

    def test_import_rejects_invalid_batch(self):
        valid = {
            "id": "legacy-002", "asset": "SL-789",
            "zone": "North", "fault": "Flickering",
            "details": "Valid report",
            "createdAt": "2026-01-01T10:00:00.000Z",
            "status": "open"
        }
        invalid = dict(valid, id="legacy-003", asset="BAD-ASSET")
        response = self.client.post(
            "/api/reports/import", json=[valid, invalid],
            headers=self.headers
        )
        self.assertEqual(response.status_code, 400)
        records = self.client.get(
            "/api/reports", headers=self.headers
        ).get_json()["reports"]
        self.assertEqual(records, [])

    def test_import_requires_authentication(self):
        response = self.client.post("/api/reports/import", json=[])
        self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()
