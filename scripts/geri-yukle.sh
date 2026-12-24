#!/bin/sh
# Kullanım: ./scripts/geri-yukle.sh 2026-12-24_030000   (backups/ klasöründeki dosya adından)
set -eu
cd "$(dirname "$0")/.."
stamp=${1:?Yedek zamanını verin, örnek: ./scripts/geri-yukle.sh 2026-12-24_030000}
[ -f "backups/db-$stamp.dump" ] || { echo "Yedek bulunamadı: $stamp" >&2; exit 1; }

docker compose stop app
docker compose exec -T db pg_restore --clean --if-exists --exit-on-error --single-transaction \
  -U stok -d stok < "backups/db-$stamp.dump"
docker compose run --rm -T --no-deps --entrypoint tar app -xzf - -C /data/uploads \
  < "backups/uploads-$stamp.tar.gz"
docker compose start app
echo "Geri yüklendi: $stamp"
