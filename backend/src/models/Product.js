const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Product = sequelize.define('Product', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  barcode: {
    type: DataTypes.STRING(100),
    allowNull: false,
    unique: true,
    validate: {
      notEmpty: { msg: 'Barkod boş olamaz' },
    },
  },
  part_number: {
    type: DataTypes.STRING(100),
    allowNull: true,
  },
  name: {
    type: DataTypes.STRING(255),
    allowNull: false,
    validate: {
      notEmpty: { msg: 'Ürün adı boş olamaz' },
    },
  },
  category: {
    type: DataTypes.STRING(100),
    defaultValue: 'Genel',
  },
  brand: {
    type: DataTypes.STRING(100),
    allowNull: true,
  },
  compatible_model: {
    type: DataTypes.STRING(255),
    allowNull: true,
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  quantity: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    validate: {
      min: { args: [0], msg: 'Stok miktarı negatif olamaz' },
    },
  },
  purchase_price: {
    type: DataTypes.DECIMAL(10, 2),
    defaultValue: 0.0,
  },
  sale_price: {
    type: DataTypes.DECIMAL(10, 2),
    defaultValue: 0.0,
  },
  min_stock: {
    type: DataTypes.INTEGER,
    defaultValue: 5,
  },
  location: {
    type: DataTypes.STRING(100),
    allowNull: true,
  },
  image_url: {
    type: DataTypes.STRING(255),
    allowNull: true,
  },
}, {
  tableName: 'products',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

module.exports = Product;
