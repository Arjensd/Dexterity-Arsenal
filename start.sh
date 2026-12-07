#!/bin/bash
# Starts the API (http://localhost:4000) and the website (http://localhost:3000). Keep this window open; Ctrl+C stops both.
cd "$(dirname "$0")"
export PATH="/Applications/Postgres.app/Contents/Versions/latest/bin:$PATH"
until pg_isready -h localhost -p 5432 >/dev/null 2>&1; do echo "⏳ Waiting for Postgres.app (open it and click Start)..."; sleep 2; done
for p in 3000 4000; do lsof -ti tcp:$p | xargs kill 2>/dev/null; done
(cd backend && npm run dev) &
BACK=$!
trap "kill $BACK 2>/dev/null" EXIT
(sleep 8; open "http://localhost:3000/login") >/dev/null 2>&1 &
cd frontend && npm run dev
