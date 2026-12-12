#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

docker info > /dev/null                     # fails here if Docker Desktop isn't running
npm install --no-audit --no-fund

docker compose down -v                      # wipe old volume so schema.sql reloads
docker compose up -d db

echo "waiting for postgres..."
for i in $(seq 1 60); do
  docker compose exec -T db pg_isready -h 127.0.0.1 -U raser -d raser > /dev/null 2>&1 && break
  [ "$i" = 60 ] && { echo "postgres never became ready: docker compose logs db"; exit 1; }
  sleep 1
done

echo -n "tables (expect 8): "
docker compose exec -T db psql -U raser -d raser -tAc \
  "select count(*) from information_schema.tables where table_schema='public'"

export DATABASE_URL=postgres://raser:raser@127.0.0.1:5432/raser
npm run test:api
