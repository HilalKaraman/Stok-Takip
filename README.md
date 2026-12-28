# Traktör Parça ve Servis Takibi

İki şubenin ortak kullandığı stok sistemi: her şube diğerinin stoğunu görür, yalnızca kendi stoğunu değiştirir.

## Kurulum

Gereken: Docker ve Docker Compose.

```bash
./kur.sh stok.ornek.com
```

Alan adı yerine sunucunun IP adresi de verilebilir; bu durumda tarayıcı sertifika uyarısı gösterir.
Alan adının DNS kaydı sunucuyu göstermeli ve 80/443 portları açık olmalıdır.

Komut ilk girişte kullanılacak `admin` şifresini yazar. Girişten sonra **Ayarlar** bölümünden:

1. Admin şifresini değiştirin.
2. Şube adlarını düzenleyin.
3. Her şube için personel hesabı açın.

**Personel** satış, servis, müşteri, mal kabul (yalnızca adet), transfer, sayım ve ürün ekleme yapar; rapor, kâr, alış fiyatı, stok hareketleri, genel satış geçmişi (müşteri kartındaki geçmiş hariç), giderler, sipariş listesi ve tedarikçiler yalnızca **yöneticiye** açıktır.

Güncelleme: `git pull && ./kur.sh`

## Kullanım

- **Arama çubuğu** her sayfadadır: USB okuyucuyla okutun, kamera düğmesiyle telefondan okutun veya yazın; fotoğraflı öneriler çıkar.
- Tek ürünle eşleşen kod ürünü açar. **Satış**, **Mal kabul** ve **iş emri** ekranlarında okutulan parça listeye eklenir.
- **Satış:** parçaları okutun, ödeme türünü seçin. Veresiye için müşteri seçilmelidir. Fiş yazdırılabilir, iade alınabilir.
- **Servis:** müşteri, traktör, parça ve işçilikle iş emri veya teklif açın. Stok, iş teslim edilip tahsil edilince düşer.
- **Müşteriler:** veresiye bakiyesi, tahsilat, traktörler ve geçmiş.
- **Sipariş listesi:** minimum stoğa düşen parçalar tedarikçiye göre; kopyalanır veya WhatsApp'a aktarılır.
- **Raporlar (yönetici):** ciro, brüt ve tahmini net kâr, KDV, giderler, kasaya giren ve çıkan, en çok ve hiç satmayan parçalar.
- **KDV:** fiyatlar KDV dahil girilir; oran üründe seçilir (varsayılan %20) ve fişte dökümü çıkar.
- **Toplu fiyat (yönetici):** Ürünler → Toplu fiyat; kategori, marka veya tedarikçiye yüzde zam/indirim, önce önizlenir.
- **Tedarikçiler ve giderler:** mal kabulde ödeme türü "Veresiye" seçilirse borç yazılır; ödemeler ve giderler kaydedilir.
- **Usta ve iş fotoğrafı:** iş emrine usta adı ve fotoğraf eklenir.
- **Parça ayırma:** açık veya beklemedeki iş emrinin parçaları satış, çıkış ve transferde kullanılamaz (teklif ayırmaz).
- **Satış iptali (yönetici):** tamamlanmış satışta "Satışı iptal et"; stok, ciro ve veresiye geri alınır, kayıt "İptal" olarak kalır.
- **Toplu sayım:** Sayım menüsünde rafı seçin, okutun veya adedi yazın, "Sayımı uygula".
- **Toplu yükleme:** Ürünler → Dışa aktar ile örnek dosyayı indirin, Excel'de doldurup "Excel yükle" ile geri verin.
  `Stok <şube adı>` sütunu o şubenin adedini yazar. Barkodların Excel'de metin biçiminde kalmasına dikkat edin.
- Kamera yalnızca HTTPS adresinde açılır. Telefonda "Ana ekrana ekle" ile uygulama gibi kullanılır.
- USB okuyucu karakterleri yanlış yazıyorsa okuyucunun klavye dilini Türkçe Q yapın.

Satış fişi bilgi amaçlıdır; e-Fatura / e-Arşiv entegrasyonu yoktur.

## Yedek

`backups/` klasörüne açılışta ve her gün veritabanı ile resimlerin yedeği alınır, 14 gün saklanır.
Geri yüklemek için dosya adındaki zamanı verin. Bu klasörü düzenli olarak sunucu dışına da kopyalayın.

```bash
./scripts/geri-yukle.sh 2026-12-24_030000
```

## Geliştirme

```bash
./test.sh
```
