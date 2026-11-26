#!/usr/bin/env python3
"""Small local Python backend for the Isatai school diary."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import sqlite3
from datetime import date

ROOT = Path(__file__).resolve().parent
DB = ROOT / "diary.sqlite3"
DAYS = set(range(6))

def initialize():
    with sqlite3.connect(DB) as conn:
        conn.execute("CREATE TABLE IF NOT EXISTS diary_state (id INTEGER PRIMARY KEY CHECK (id = 1), payload TEXT NOT NULL)")
        conn.execute("INSERT OR IGNORE INTO diary_state (id, payload) VALUES (1, ?)", (json.dumps({"lessons": [], "tasks": []}),))

def valid_state(payload):
    if not isinstance(payload, dict) or not isinstance(payload.get("lessons"), list) or not isinstance(payload.get("tasks"), list):
        raise ValueError("Expected lessons and tasks arrays")
    if len(payload["lessons"]) > 500 or len(payload["tasks"]) > 500:
        raise ValueError("Too many entries")
    lessons = []
    for item in payload["lessons"]:
        if not isinstance(item, dict):
            raise ValueError("Invalid lesson")
        subject = str(item.get("subject", "")).strip()[:50]
        room = str(item.get("room", "")).strip()[:40]
        time = str(item.get("time", ""))
        day = item.get("day")
        if not subject or not isinstance(day, int) or day not in DAYS or len(time) != 5 or time[2] != ":" or not time[:2].isdigit() or not time[3:].isdigit() or int(time[:2]) > 23 or int(time[3:]) > 59:
            raise ValueError("Invalid lesson fields")
        lessons.append({"subject": subject, "room": room, "time": time, "day": day})
    tasks = []
    for item in payload["tasks"]:
        if not isinstance(item, dict):
            raise ValueError("Invalid task")
        text = str(item.get("text", "")).strip()[:100]
        due = item.get("due", "")
        if not isinstance(due, str):
            raise ValueError("Invalid task due date")
        if due:
            try:
                date.fromisoformat(due)
            except ValueError as exc:
                raise ValueError("Invalid task due date") from exc
        if not text:
            raise ValueError("Task text is required")
        tasks.append({"text": text, "done": bool(item.get("done", False)), "due": due})
    return {"lessons": lessons, "tasks": tasks}

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/api/state":
            with sqlite3.connect(DB) as conn:
                payload = conn.execute("SELECT payload FROM diary_state WHERE id = 1").fetchone()[0]
            self.send_json(200, json.loads(payload))
        else:
            super().do_GET()

    def do_PUT(self):
        if self.path != "/api/state":
            self.send_error(404)
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length < 1 or length > 200_000:
                raise ValueError("Request body size is invalid")
            payload = valid_state(json.loads(self.rfile.read(length).decode("utf-8")))
            with sqlite3.connect(DB) as conn:
                conn.execute("UPDATE diary_state SET payload = ? WHERE id = 1", (json.dumps(payload, ensure_ascii=False),))
            self.send_json(200, {"ok": True})
        except (ValueError, UnicodeDecodeError, json.JSONDecodeError) as exc:
            self.send_json(400, {"error": str(exc)})

    def log_message(self, fmt, *args):
        print("%s - %s" % (self.log_date_time_string(), fmt % args))

if __name__ == "__main__":
    initialize()
    server = ThreadingHTTPServer(("127.0.0.1", 8000), Handler)
    print("\u0414\u043d\u0435\u0432\u043d\u0438\u043a \u0434\u043e\u0441\u0442\u0443\u043f\u0435\u043d: http://127.0.0.1:8000")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n\u0421\u0435\u0440\u0432\u0435\u0440 \u043e\u0441\u0442\u0430\u043d\u043e\u0432\u043b\u0435\u043d")
    finally:
        server.server_close()
