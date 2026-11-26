import json
import tempfile
import unittest
from pathlib import Path

from app import create_app


class DiaryApiTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        database = Path(self.temp_dir.name) / "test.sqlite3"
        self.client = create_app(database).test_client()

    def tearDown(self):
        self.temp_dir.cleanup()

    def test_state_can_be_saved_and_loaded(self):
        state = {
            "lessons": [
                {"subject": "Математика", "day": 0, "time": "08:30", "room": "12"}
            ],
            "tasks": [{"text": "Решить задачу", "done": True}],
        }

        saved = self.client.put("/api/state", json=state)

        self.assertEqual(saved.status_code, 200)
        self.assertEqual(self.client.get("/api/state").get_json(), state)

    def test_rejects_invalid_lesson_day(self):
        response = self.client.put(
            "/api/state",
            json={
                "lessons": [
                    {"subject": "Математика", "day": True, "time": "08:30", "room": ""}
                ],
                "tasks": [],
            },
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("error", response.get_json())

    def test_rejects_invalid_task_completion_value(self):
        response = self.client.put(
            "/api/state",
            data=json.dumps(
                {"lessons": [], "tasks": [{"text": "Прочитать", "done": "yes"}]}
            ),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 400)

    def test_rejects_malformed_json(self):
        response = self.client.put(
            "/api/state", data="{", content_type="application/json"
        )

        self.assertEqual(response.status_code, 400)
