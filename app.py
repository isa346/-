#!/usr/bin/env python3
"""Flask backend for the Isatai school diary."""

import json
import re
import sqlite3
from contextlib import closing
from pathlib import Path
from typing import Any

from flask import Flask, jsonify, request, send_from_directory

ROOT = Path(__file__).resolve().parent
FRONTEND_DIST = ROOT / "frontend" / "dist"
DAYS = set(range(6))
TIME_PATTERN = re.compile(r"^(?:[01]\d|2[0-3]):[0-5]\d$")
EMPTY_STATE = {"lessons": [], "tasks": []}


def valid_state(payload: Any) -> dict[str, list[dict[str, Any]]]:
    if (
        not isinstance(payload, dict)
        or not isinstance(payload.get("lessons"), list)
        or not isinstance(payload.get("tasks"), list)
    ):
        raise ValueError("Expected lessons and tasks arrays")
    if len(payload["lessons"]) > 500 or len(payload["tasks"]) > 500:
        raise ValueError("Too many entries")

    lessons = []
    for item in payload["lessons"]:
        if not isinstance(item, dict):
            raise ValueError("Invalid lesson")
        subject = item.get("subject")
        room = item.get("room", "")
        time = item.get("time")
        day = item.get("day")
        if (
            not isinstance(subject, str)
            or not subject.strip()
            or len(subject.strip()) > 50
            or not isinstance(room, str)
            or len(room.strip()) > 40
            or not isinstance(time, str)
            or not TIME_PATTERN.fullmatch(time)
            or type(day) is not int
            or day not in DAYS
        ):
            raise ValueError("Invalid lesson fields")
        lessons.append(
            {
                "subject": subject.strip(),
                "room": room.strip(),
                "time": time,
                "day": day,
            }
        )

    tasks = []
    for item in payload["tasks"]:
        if not isinstance(item, dict):
            raise ValueError("Invalid task")
        text = item.get("text")
        done = item.get("done", False)
        if (
            not isinstance(text, str)
            or not text.strip()
            or len(text.strip()) > 100
            or not isinstance(done, bool)
        ):
            raise ValueError("Invalid task fields")
        tasks.append({"text": text.strip(), "done": done})

    return {"lessons": lessons, "tasks": tasks}


def create_app(database: str | Path | None = None) -> Flask:
    app = Flask(__name__)
    app.config["DATABASE"] = str(database or ROOT / "diary.sqlite3")
    app.config["MAX_CONTENT_LENGTH"] = 200_000
    Path(app.config["DATABASE"]).parent.mkdir(parents=True, exist_ok=True)

    def connect_database() -> sqlite3.Connection:
        return sqlite3.connect(app.config["DATABASE"])

    with closing(connect_database()) as connection:
        with connection:
            connection.execute(
                "CREATE TABLE IF NOT EXISTS diary_state "
                "(id INTEGER PRIMARY KEY CHECK (id = 1), payload TEXT NOT NULL)"
            )
            connection.execute(
                "INSERT OR IGNORE INTO diary_state (id, payload) VALUES (1, ?)",
                (json.dumps(EMPTY_STATE),),
            )

    @app.get("/api/state")
    def get_state():
        with closing(connect_database()) as connection:
            row = connection.execute(
                "SELECT payload FROM diary_state WHERE id = 1"
            ).fetchone()
        return jsonify(json.loads(row[0]))

    @app.put("/api/state")
    def put_state():
        payload = request.get_json(silent=True)
        if payload is None:
            return jsonify(error="Expected a valid JSON body"), 400
        try:
            state = valid_state(payload)
        except ValueError as error:
            return jsonify(error=str(error)), 400

        with closing(connect_database()) as connection:
            with connection:
                connection.execute(
                    "UPDATE diary_state SET payload = ? WHERE id = 1",
                    (json.dumps(state, ensure_ascii=False),),
                )
        return jsonify(ok=True)

    @app.errorhandler(413)
    def request_too_large(_error):
        return jsonify(error="Request body is too large"), 413

    @app.get("/")
    def index():
        if not (FRONTEND_DIST / "index.html").is_file():
            return (
                "Frontend is not built. Run `npm --prefix frontend run build`.",
                503,
            )
        return send_from_directory(FRONTEND_DIST, "index.html")

    @app.get("/<path:asset_path>")
    def frontend_asset(asset_path: str):
        asset = FRONTEND_DIST / asset_path
        if asset.is_file():
            return send_from_directory(FRONTEND_DIST, asset_path)
        if (FRONTEND_DIST / "index.html").is_file():
            return send_from_directory(FRONTEND_DIST, "index.html")
        return jsonify(error="Frontend is not built"), 404

    return app


app = create_app()


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=8000)
