#!/bin/bash

# Renkli Çıktılar İçin
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m' # Renk Yok

echo -e "${BLUE}=== Traktör Parça Stok Takip - Docker Multi-Platform (Windows & Linux & Mac) Yükleme Aracı ===${NC}"
echo "Lütfen işlemlere başlamadan önce 'docker login' yaptığınızdan emin olun!"
echo "Hesap: hilalkaraman"
echo ""

# Buildx ortamını hazırla
echo -e "${BLUE}[1/3] Docker Buildx (Çoklu Mimari Desteği) ayarlanıyor...${NC}"
# Eğer multiarch-builder yoksa oluştur ve kullan, varsa direkt kullan
docker buildx create --use --name multiarch-builder 2>/dev/null || docker buildx use multiarch-builder

# Backend İmajı Oluşturuluyor ve Yükleniyor
echo -e "${BLUE}[2/3] Backend imajı derleniyor ve Docker Hub'a yükleniyor (Windows & Mac uyumlu)...${NC}"
docker buildx build --platform linux/amd64,linux/arm64 -t hilalkaraman/stoktakip-backend:latest --push ./backend
if [ $? -ne 0 ]; then
    echo "HATA: Backend derleme işlemi başarısız oldu!"
    exit 1
fi

# Frontend İmajı Oluşturuluyor ve Yükleniyor
echo -e "${BLUE}[3/3] Frontend imajı derleniyor ve Docker Hub'a yükleniyor (Windows & Mac uyumlu)...${NC}"
docker buildx build --platform linux/amd64,linux/arm64 -t hilalkaraman/stoktakip-frontend:latest --push ./frontend
if [ $? -ne 0 ]; then
    echo "HATA: Frontend derleme işlemi başarısız oldu!"
    exit 1
fi

echo -e "${GREEN}=== İŞLEM BAŞARILI ===${NC}"
echo "Tüm imajlar Docker Hub hesabınıza başarıyla yüklendi!"
echo "İmajlar artık hem x86_64/AMD64 (Windows / Eski Mac / Linux) hem de ARM64 (Yeni Mac) bilgisayarlarda sorunsuz çalışacaktır."
echo "Artık 'kurulum' klasörünü müşteriye vererek sistemi çalıştırabilirsiniz."
