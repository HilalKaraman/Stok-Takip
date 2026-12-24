#!/bin/sh
# İlk kurulum ve güncelleme. Kullanım: ./kur.sh [alan-adı-veya-IP]
set -eu
cd "$(dirname "$0")"

random_hex() { head -c "$1" /dev/urandom | od -An -tx1 | tr -d ' \n'; }

if [ ! -f .env ]; then
  umask 077
  cat > .env <<ENV
SITE_ADDRESS=${1:-localhost}
BRANCH_NAMES="Merkez,Şube 2"
ADMIN_PASSWORD=$(random_hex 8)
DB_PASSWORD=$(random_hex 24)
ENV
  echo ".env oluşturuldu."
elif [ -n "${1:-}" ]; then
  sed -i "s/^SITE_ADDRESS=.*/SITE_ADDRESS=$1/" .env
fi

mkdir -p backups
docker compose up -d --build --wait

echo
echo "Sistem hazır: https://$(grep '^SITE_ADDRESS=' .env | cut -d= -f2)"
echo "İlk giriş — kullanıcı: admin, şifre: $(grep '^ADMIN_PASSWORD=' .env | cut -d= -f2)"
