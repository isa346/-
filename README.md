# Isatai School Diary

A school diary with a weekly lesson schedule and homework list. The Python server stores data in SQLite (`diary.sqlite3`).

## Run

1. Install Python 3.10 or later.
2. From this folder, run `python server.py`.
3. On this computer, open http://127.0.0.1:8000.
4. On another device on the same local network, open `http://<this-computer-LAN-IP>:8000` (for example, http://192.168.1.64:8000).

Stop the server with Ctrl+C. The database is created automatically. The Windows firewall rule should allow TCP port 8000 from the local subnet only.
