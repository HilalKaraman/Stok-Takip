// Merkezi hata yakalama middleware
const errorHandler = (err, req, res, next) => {
  console.error('Hata:', err.message);
  console.error('Stack:', err.stack);

  // Sequelize doğrulama hataları
  if (err.name === 'SequelizeValidationError') {
    const errors = err.errors.map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: 'Doğrulama hatası',
      errors,
    });
  }

  // Sequelize unique constraint hataları
  if (err.name === 'SequelizeUniqueConstraintError') {
    return res.status(409).json({
      success: false,
      message: 'Bu kayıt zaten mevcut',
      errors: [err.errors[0]?.message || 'Benzersizlik çakışması'],
    });
  }

  // Genel hata
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Sunucu hatası',
  });
};

module.exports = errorHandler;
