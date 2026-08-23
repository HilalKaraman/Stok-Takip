-- Traktör Parça Stok Takip - Veritabanı Şeması
-- PostgreSQL 16

-- Ürünler Tablosu
CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    barcode VARCHAR(100) UNIQUE NOT NULL,
    part_number VARCHAR(100),
    name VARCHAR(255) NOT NULL,
    category VARCHAR(100) DEFAULT 'Genel',
    brand VARCHAR(100),
    compatible_model VARCHAR(255),
    description TEXT,
    quantity INTEGER DEFAULT 0,
    purchase_price DECIMAL(10, 2) DEFAULT 0.00,
    sale_price DECIMAL(10, 2) DEFAULT 0.00,
    min_stock INTEGER DEFAULT 5,
    location VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Stok Hareketleri Tablosu
CREATE TABLE IF NOT EXISTS stock_movements (
    id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    type VARCHAR(10) NOT NULL CHECK (type IN ('giris', 'cikis')),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    note TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- updated_at otomatik güncelleme fonksiyonu
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger: Ürün güncellendiğinde updated_at otomatik güncellenir
CREATE TRIGGER update_products_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Indeksler (Performans)
CREATE INDEX idx_products_barcode ON products(barcode);
CREATE INDEX idx_products_part_number ON products(part_number);
CREATE INDEX idx_products_category ON products(category);
CREATE INDEX idx_products_name ON products(name);
CREATE INDEX idx_stock_movements_product_id ON stock_movements(product_id);
CREATE INDEX idx_stock_movements_type ON stock_movements(type);
CREATE INDEX idx_stock_movements_created_at ON stock_movements(created_at);

-- Örnek Veriler (Test için)
INSERT INTO products (barcode, name, category, brand, compatible_model, description, quantity, purchase_price, sale_price, min_stock, location) VALUES
('8680001000011', 'Motor Yağ Filtresi', 'Motor', 'Mann Filter', 'Massey Ferguson 240', 'Orijinal yağ filtresi, tüm MF 240 serisi için uyumlu', 25, 85.00, 120.00, 10, 'A-Raf-1'),
('8680001000028', 'Hava Filtresi', 'Motor', 'Fleetguard', 'New Holland TT55', 'Yüksek verimli hava filtresi', 15, 120.00, 180.00, 5, 'A-Raf-2'),
('8680001000035', 'Debriyaj Baskı', 'Şanzıman', 'Valeo', 'Massey Ferguson 285', '12 inç debriyaj baskı plakası', 8, 450.00, 650.00, 3, 'B-Raf-1'),
('8680001000042', 'Arka Aks Keçesi', 'Aks', 'Corteco', 'Fiat 480', 'Sol ve sağ arka aks keçesi, NBR malzeme', 30, 35.00, 55.00, 10, 'C-Raf-3'),
('8680001000059', 'Hidrolik Pompa', 'Hidrolik', 'Bosch Rexroth', 'John Deere 5055E', '40 cc/rev hidrolik pompa, 3 pistonlu', 4, 2500.00, 3200.00, 2, 'D-Raf-1'),
('8680001000066', 'Fan Kayışı', 'Motor', 'Gates', 'Case IH JX55', 'V tipi fan kayışı, 10x1050mm', 20, 45.00, 75.00, 8, 'A-Raf-3'),
('8680001000073', 'Rot Başı', 'Direksiyon', 'TRW', 'Steyr 8073', 'Sol rot başı, M24x1.5 diş', 12, 180.00, 260.00, 5, 'E-Raf-2'),
('8680001000080', 'Mazot Filtresi', 'Yakıt', 'Delphi', 'Massey Ferguson 265', 'Primer mazot filtresi, su ayırıcılı', 18, 95.00, 140.00, 8, 'A-Raf-4');

-- Örnek Stok Hareketleri
INSERT INTO stock_movements (product_id, type, quantity, note) VALUES
(1, 'giris', 25, 'İlk stok girişi'),
(2, 'giris', 15, 'İlk stok girişi'),
(3, 'giris', 10, 'İlk stok girişi'),
(3, 'cikis', 2, 'Müşteri satışı - Ahmet Çiftçi'),
(4, 'giris', 30, 'İlk stok girişi'),
(5, 'giris', 4, 'İlk stok girişi'),
(6, 'giris', 20, 'İlk stok girişi'),
(7, 'giris', 12, 'İlk stok girişi'),
(8, 'giris', 18, 'İlk stok girişi');
