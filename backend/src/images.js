const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const multer = require('multer');
const sharp = require('sharp');
const config = require('./config');
const { HttpError } = require('./errors');

const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxImageBytes, files: 1 },
}).single('image');

// Her resim yeniden kodlanır: resim olmayan dosya reddedilir, telefon fotoğrafı küçülür.
async function saveImage(file) {
  if (!file) return null;
  const fileName = `${crypto.randomUUID()}.webp`;
  await fs.mkdir(config.uploadDir, { recursive: true });
  try {
    await sharp(file.buffer)
      .rotate()
      .resize({
        width: config.maxImageEdgePx,
        height: config.maxImageEdgePx,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp()
      .toFile(path.join(config.uploadDir, fileName));
  } catch {
    throw new HttpError(400, 'Dosya geçerli bir resim değil');
  }
  return fileName;
}

module.exports = { uploadImage, saveImage };
