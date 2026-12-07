#!/bin/bash
# Resets ALL demo data (every member's features) – run before a demo so every flow starts fresh.
# It also syncs the database tables with prisma/schema.prisma (needed after pulling new features, e.g. [M4] Module 2).
cd "$(dirname "$0")/backend"
export PATH="/Applications/Postgres.app/Contents/Versions/latest/bin:$PATH"
npx prisma generate >/dev/null && npx prisma db push || exit 1
rm -rf uploads
npm run seed && echo "✅ Demo data reset (password for every account: Password123!)"
