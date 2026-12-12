#!/usr/bin/env bash
# One-shot setup for manual testing in the browser (Git Bash on Windows).
#
#   bash setup-manual.sh           full reset: wipes the DB volume, reloads schema.sql + both seeds
#   bash setup-manual.sh --seed    keep the DB, only reload the seeds (fastest way to get fresh test data)
#
# It does NOT start the servers (they need their own terminals); it prints the two commands at the end.
set -euo pipefail
cd "$(dirname "$0")"   # repo root

MODE="${1:-full}"
PSQL=(docker compose exec -T db psql -U raser -d raser -v ON_ERROR_STOP=1)

echo "==> Docker"
if ! docker info > /dev/null 2>&1; then
  echo "Docker Desktop is not running. Start it, wait for 'Engine running', then re-run this script." >&2
  exit 1
fi

echo "==> npm install (if needed)"
[ -d node_modules ] || npm install --no-audit --no-fund

if [ ! -f backend/.env ] && [ -f backend/.env.example ]; then
  cp backend/.env.example backend/.env
  echo "    created backend/.env from .env.example"
fi

if [ "$MODE" != "--seed" ]; then
  echo "==> Fresh database (docker compose down -v, then up)"
  docker compose down -v
fi
docker compose up -d db

echo "==> Waiting for Postgres"
ready=0
for _ in $(seq 1 60); do
  if docker compose exec -T db pg_isready -h 127.0.0.1 -U raser -d raser > /dev/null 2>&1; then ready=1; break; fi
  sleep 1
done
if [ "$ready" -ne 1 ]; then echo "Postgres did not become ready: docker compose logs db" >&2; exit 1; fi

tables="$("${PSQL[@]}" -tA -c "select count(*) from information_schema.tables where table_schema='public'")"
if [ "$tables" -lt 8 ]; then
  echo "    schema missing ($tables tables), loading schema.sql"
  "${PSQL[@]}" < schema.sql
fi

echo "==> Seeds (order matters: seed-reviewer-test patches two of seed-example2's reviewers)"
for f in seed-example2 seed-reviewer-test; do
  echo "    $f.sql"
  "${PSQL[@]}" < "backend/scripts/$f.sql" > /dev/null
done

echo "==> Check"
"${PSQL[@]}" -c "select j.journal_id, j.name, j.withdrawn_at from journal j order by 1"

cat <<'MSG'

Setup done. Now open TWO more Git Bash terminals in this folder:

  Terminal A (API, http://localhost:3001)
    export DATABASE_URL=postgres://raser:raser@127.0.0.1:5432/raser
    npm run dev:api

  Terminal B (website, http://localhost:5173)
    npm run dev

Sanity check the API from any terminal (should print a JSON review with "status":"Completed"):
    curl -s -X POST http://localhost:3001/review/access -H 'Content-Type: application/json' \
      -d '{"reviewToken":"rvDone000001","pin":"246810"}' | head -c 200; echo

Reset the test data any time (keeps Docker running):  bash setup-manual.sh --seed

Logins                                              Reviewer links (http://localhost:5173/...)
  editor-test@example.org / password123 (Test Journal)  /r/rvProg000001  PIN 042817  InProgress, 4 of 10 answered
  example2@gmail.com      / password    (Example Journal) /r/rvFresh00001  PIN 135790  link issued, not opened yet
                                                          /r/rvDone000001  PIN 246810  Completed (score 36)
                                                          /r/rvWdrn000001  PIN 111111  withdrawn paper (must say invalid)
MSG
