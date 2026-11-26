# Isatai School Diary

A school diary with a weekly lesson schedule and homework list. The React
frontend talks to a Flask API, and entries are stored in SQLite
(`diary.sqlite3`).

## Requirements

- Python 3.10 or later
- Node.js 20 or later and npm

## Development

1. Install the backend dependency: `python -m pip install -r requirements.txt`.
2. Start the API: `python app.py`.
3. In a separate terminal, install frontend dependencies and start Vite:
   `cd frontend && npm install && npm run dev`.
4. Open the Vite URL shown in the terminal (usually http://127.0.0.1:5173).

## Production

Build the React app with `npm --prefix frontend install` and
`npm --prefix frontend run build`, then run `python app.py` and open
http://127.0.0.1:8000. The database is created automatically.
