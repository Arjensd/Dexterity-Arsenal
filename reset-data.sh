#!/bin/bash
# Resets ALL demo data (every member's features) – run before a demo so every flow starts fresh.
cd "$(dirname "$0")/backend"
rm -rf uploads
npm run seed && echo "✅ Demo data reset (password for every account: Password123!)"
