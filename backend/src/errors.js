const multer = require('multer');

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const UNIQUE_VIOLATION = '23505';
const FOREIGN_KEY_VIOLATION = '23503';
const CHECK_VIOLATION = '23514';

function describe(error) {
  if (error.code === UNIQUE_VIOLATION) return [409, 'Bu kayıt zaten var (kod veya ad kullanılıyor)'];
  if (error.code === FOREIGN_KEY_VIOLATION) return [400, 'Geçersiz şube veya ürün'];
  if (error.code === CHECK_VIOLATION) return [400, 'Eksik veya geçersiz bilgi (personel için şube zorunlu)'];
  if (error instanceof multer.MulterError) return [400, 'Resim yüklenemedi (dosya çok büyük olabilir)'];
  if (error.status && error.status < 500) return [error.status, error.message];
  return [500, 'Sunucu hatası'];
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const [status, message] = describe(error);
  if (status === 500) console.error(error);
  return res.status(status).json({ message });
}

module.exports = { HttpError, errorHandler };
