CREATE TABLE IF NOT EXISTS branches (
    id   SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS users (
    id            SERIAL PRIMARY KEY,
    username      TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL CHECK (role IN ('admin', 'staff')),
    branch_id     INTEGER REFERENCES branches(id),
    active        BOOLEAN NOT NULL DEFAULT TRUE,
    CHECK (role = 'admin' OR branch_id IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS products (
    id               SERIAL PRIMARY KEY,
    barcode          TEXT NOT NULL,
    part_number      TEXT,
    name             TEXT NOT NULL,
    category         TEXT NOT NULL DEFAULT 'Genel',
    brand            TEXT,
    compatible_model TEXT,
    description      TEXT,
    purchase_price   NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (purchase_price >= 0),
    sale_price       NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (sale_price >= 0),
    image_file       TEXT,
    archived_at      TIMESTAMPTZ,
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Arşivlenen ürünün kodu yeni bir üründe tekrar kullanılabilir.
CREATE UNIQUE INDEX IF NOT EXISTS products_active_barcode
    ON products (barcode) WHERE archived_at IS NULL;

-- Satırı olmayan (ürün, şube) çifti "stok 0" demektir.
CREATE TABLE IF NOT EXISTS stock (
    product_id INTEGER NOT NULL REFERENCES products(id),
    branch_id  INTEGER NOT NULL REFERENCES branches(id),
    quantity   INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    min_stock  INTEGER NOT NULL DEFAULT 5 CHECK (min_stock >= 0),
    location   TEXT,
    PRIMARY KEY (product_id, branch_id)
);

CREATE TABLE IF NOT EXISTS stock_movements (
    id                    SERIAL PRIMARY KEY,
    product_id            INTEGER NOT NULL REFERENCES products(id),
    branch_id             INTEGER NOT NULL REFERENCES branches(id),
    user_id               INTEGER NOT NULL REFERENCES users(id),
    type                  TEXT NOT NULL CHECK (type IN ('giris', 'cikis', 'transfer', 'sayim')),
    change                INTEGER NOT NULL CHECK (change <> 0),
    counterpart_branch_id INTEGER REFERENCES branches(id),
    note                  TEXT,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS movements_by_date ON stock_movements (created_at DESC);
CREATE INDEX IF NOT EXISTS movements_by_product ON stock_movements (product_id, created_at DESC);

-- Türkçe karakter duyarsız arama: "yag" yazınca "Yağ" bulunur.
CREATE OR REPLACE FUNCTION tr_fold(value TEXT) RETURNS TEXT AS $$
    SELECT lower(translate(value, 'İIıŞşĞğÜüÖöÇç', 'iiissgguuoocc'))
$$ LANGUAGE sql IMMUTABLE;

-- ---- Satış, servis, müşteri ve tedarikçi ----

CREATE TABLE IF NOT EXISTS suppliers (
    id    SERIAL PRIMARY KEY,
    name  TEXT NOT NULL UNIQUE,
    phone TEXT
);

ALTER TABLE products ADD COLUMN IF NOT EXISTS alt_codes TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE products ADD COLUMN IF NOT EXISTS supplier_id INTEGER REFERENCES suppliers(id);

CREATE TABLE IF NOT EXISTS customers (
    id      SERIAL PRIMARY KEY,
    name    TEXT NOT NULL,
    phone   TEXT,
    address TEXT,
    note    TEXT
);

CREATE TABLE IF NOT EXISTS vehicles (
    id          SERIAL PRIMARY KEY,
    customer_id INTEGER NOT NULL REFERENCES customers(id),
    model       TEXT NOT NULL,
    plate       TEXT,
    serial_no   TEXT
);

-- Satış ve servis iş emri aynı belgedir; stok yalnızca tamamlanınca düşer.
CREATE TABLE IF NOT EXISTS documents (
    id             SERIAL PRIMARY KEY,
    kind           TEXT NOT NULL CHECK (kind IN ('satis', 'servis')),
    status         TEXT NOT NULL CHECK (status IN ('teklif', 'acik', 'beklemede', 'tamamlandi', 'iptal')),
    branch_id      INTEGER NOT NULL REFERENCES branches(id),
    user_id        INTEGER NOT NULL REFERENCES users(id),
    customer_id    INTEGER REFERENCES customers(id),
    vehicle_id     INTEGER REFERENCES vehicles(id),
    note           TEXT,
    payment_method TEXT CHECK (payment_method IN ('nakit', 'kart', 'havale', 'veresiye')),
    total          NUMERIC(14, 2) NOT NULL DEFAULT 0,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at   TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS documents_by_date ON documents (created_at DESC);
CREATE INDEX IF NOT EXISTS documents_by_customer ON documents (customer_id);

-- product_id boşsa satır işçilik veya serbest kalemdir.
CREATE TABLE IF NOT EXISTS document_lines (
    id                SERIAL PRIMARY KEY,
    document_id       INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    product_id        INTEGER REFERENCES products(id),
    description       TEXT NOT NULL,
    quantity          INTEGER NOT NULL CHECK (quantity > 0),
    unit_price        NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
    unit_cost         NUMERIC(12, 2) NOT NULL DEFAULT 0,
    returned_quantity INTEGER NOT NULL DEFAULT 0 CHECK (returned_quantity BETWEEN 0 AND quantity)
);
CREATE INDEX IF NOT EXISTS lines_by_document ON document_lines (document_id);

CREATE TABLE IF NOT EXISTS returns (
    id         SERIAL PRIMARY KEY,
    line_id    INTEGER NOT NULL REFERENCES document_lines(id),
    user_id    INTEGER NOT NULL REFERENCES users(id),
    quantity   INTEGER NOT NULL CHECK (quantity > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS payments (
    id          SERIAL PRIMARY KEY,
    customer_id INTEGER NOT NULL REFERENCES customers(id),
    branch_id   INTEGER NOT NULL REFERENCES branches(id),
    user_id     INTEGER NOT NULL REFERENCES users(id),
    amount      NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
    method      TEXT NOT NULL CHECK (method IN ('nakit', 'kart', 'havale')),
    note        TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE stock_movements ADD COLUMN IF NOT EXISTS document_id INTEGER REFERENCES documents(id);
ALTER TABLE stock_movements DROP CONSTRAINT IF EXISTS stock_movements_type_check;
ALTER TABLE stock_movements ADD CONSTRAINT stock_movements_type_check
    CHECK (type IN ('giris', 'cikis', 'transfer', 'sayim', 'satis', 'iade'));

-- ---- KDV (fiyatlar KDV dahildir), alışlar, giderler, servis ----

ALTER TABLE products ADD COLUMN IF NOT EXISTS vat_rate INTEGER NOT NULL DEFAULT 20 CHECK (vat_rate BETWEEN 0 AND 100);
ALTER TABLE document_lines ADD COLUMN IF NOT EXISTS vat_rate INTEGER NOT NULL DEFAULT 20;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS technician TEXT;

CREATE TABLE IF NOT EXISTS document_photos (
    id          SERIAL PRIMARY KEY,
    document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    image_file  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS purchases (
    id          SERIAL PRIMARY KEY,
    supplier_id INTEGER REFERENCES suppliers(id),
    branch_id   INTEGER NOT NULL REFERENCES branches(id),
    user_id     INTEGER NOT NULL REFERENCES users(id),
    total       NUMERIC(14, 2) NOT NULL,
    method      TEXT NOT NULL CHECK (method IN ('nakit', 'kart', 'havale', 'veresiye')),
    note        TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (method <> 'veresiye' OR supplier_id IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS supplier_payments (
    id          SERIAL PRIMARY KEY,
    supplier_id INTEGER NOT NULL REFERENCES suppliers(id),
    branch_id   INTEGER NOT NULL REFERENCES branches(id),
    user_id     INTEGER NOT NULL REFERENCES users(id),
    amount      NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
    method      TEXT NOT NULL CHECK (method IN ('nakit', 'kart', 'havale')),
    note        TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS expenses (
    id         SERIAL PRIMARY KEY,
    branch_id  INTEGER NOT NULL REFERENCES branches(id),
    user_id    INTEGER NOT NULL REFERENCES users(id),
    category   TEXT NOT NULL,
    amount     NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
    method     TEXT NOT NULL CHECK (method IN ('nakit', 'kart', 'havale')),
    note       TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---- Müşteri belgesindeki firma ve şube iletişim bilgileri ----

ALTER TABLE branches ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE branches ADD COLUMN IF NOT EXISTS phone TEXT;

CREATE TABLE IF NOT EXISTS company (
    id   BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id), -- tek satır
    name TEXT
);

-- KDV mükellefi olmayan işletme için kapatılır; yeni belge satırları %0 ile kaydedilir.
ALTER TABLE company ADD COLUMN IF NOT EXISTS vat_enabled BOOLEAN NOT NULL DEFAULT TRUE;

-- Tamamlanmış satışın iptali: kimin, ne zaman yaptığı saklanır.
ALTER TABLE documents ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS cancelled_by INTEGER REFERENCES users(id);
