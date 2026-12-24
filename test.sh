#!/bin/sh
# Sunucu testlerini geçici bir PostgreSQL üzerinde çalıştırır.
set -eu
cd "$(dirname "$0")/backend"
name="stok-test-db-$$"
docker run -d --rm --name "$name" -e POSTGRES_PASSWORD=test -p 127.0.0.1::5432 postgres:16-alpine >/dev/null
trap 'docker stop "$name" >/dev/null' EXIT
until docker exec "$name" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; do sleep 1; done
export DATABASE_URL="postgres://postgres:test@$(docker port "$name" 5432/tcp)/postgres"
[ -d node_modules ] || npm ci
npm test
