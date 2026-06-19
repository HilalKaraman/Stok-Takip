const express = require('express');
const cors = require('cors');
const sequelize = require('./config/db');
const errorHandler = require('./middleware/errorHandler');

// Route dosyaları
const productRoutes = require('./routes/products');
const stockRoutes = require('./routes/stock');
const barcodeRoutes = require('./routes/barcode');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
const path = require('path');
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// API Route'ları
app.use('/api/products', productRoutes);
app.use('/api/stock', stockRoutes);
app.use('/api/barcode', barcodeRoutes);

// Sağlık kontrolü
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Traktör Parça Stok Takip API çalışıyor!',
    timestamp: new Date().toISOString(),
  });
});

// Hata yakalama middleware
app.use(errorHandler);

// Veritabanı bağlantısı ve sunucu başlatma
const startServer = async () => {
  try {
    await sequelize.authenticate();
    console.log('✅ PostgreSQL bağlantısı başarılı');

    // Tabloları senkronize et (init.sql zaten oluşturmuş olacak)
    // alter: true mevcut tablolara yeni sütun ekler ama veri kaybetmez
    await sequelize.sync({ alter: true });
    console.log('✅ Modeller senkronize edildi');

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 Sunucu http://0.0.0.0:${PORT} adresinde çalışıyor`);
      console.log(`📦 API: http://localhost:${PORT}/api`);
      console.log(`❤️  Sağlık: http://localhost:${PORT}/api/health`);
    });
  } catch (err) {
    console.error('❌ Sunucu başlatılamadı:', err.message);
    process.exit(1);
  }
};

startServer();
