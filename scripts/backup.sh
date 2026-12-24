#!/bin/sh
# Açılışta ve sonra her 24 saatte bir veritabanı + resim yedeği alır.
set -u
KEEP_DAYS=14

while true; do
  stamp=$(date +%F_%H%M%S)
  if pg_dump -Fc -f /backups/db.tmp && tar -czf /backups/uploads.tmp -C /uploads .; then
    mv /backups/db.tmp "/backups/db-$stamp.dump"
    mv /backups/uploads.tmp "/backups/uploads-$stamp.tar.gz"
    find /backups -type f -mtime +"$KEEP_DAYS" -delete
    echo "Yedek alındı: $stamp"
  else
    echo "HATA: yedek alınamadı" >&2
  fi
  sleep 86400
done
