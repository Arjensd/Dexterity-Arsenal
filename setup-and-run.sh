#!/bin/bash
# Dexterity Arsenal – first-time setup on macOS (Postgres.app) + start both servers.
# Run from Terminal:  ./setup-and-run.sh      (afterwards use ./start.sh)
cd "$(dirname "$0")"
export PATH="/Applications/Postgres.app/Contents/Versions/latest/bin:$PATH"
DB=dexterity

echo "== Checking tools"
node -v || { echo "❌ Node.js not found – install it from nodejs.org (v20+)"; exit 1; }
pg_isready -h localhost -p 5432 || { echo "❌ PostgreSQL is not running – open Postgres.app and click Start"; exit 1; }

echo "== Database '$DB'"
createdb -h localhost "$DB" 2>/dev/null && echo "created" || echo "already exists"

echo "== Backend"
cd backend
if [ ! -f .env ]; then
  cp .env.example .env
  # Postgres.app: user = your Mac username, no password
  sed -i '' "s#^DATABASE_URL=.*#DATABASE_URL=\"postgresql://$(whoami)@localhost:5432/$DB?schema=public\"#" .env
  sed -i '' "s#^JWT_SECRET=.*#JWT_SECRET=$(openssl rand -hex 24)#" .env
fi
npm install --no-audit --no-fund || exit 1
npm run setup || exit 1          # prisma generate + db push + seed demo data
cd ..

echo "== Frontend"
cd frontend
[ -f .env.local ] || cp .env.local.example .env.local
npm install --no-audit --no-fund || exit 1
cd ..

./start.sh
