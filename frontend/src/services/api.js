import axios from 'axios';

const API_URL = '/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// ===== ÜRÜN API =====

// Tüm ürünleri getir
export const getProducts = async (params = {}) => {
  const response = await api.get('/products', { params });
  return response.data;
};

// Dashboard istatistikleri
export const getStats = async () => {
  const response = await api.get('/products/stats');
  return response.data;
};

// Kategorileri getir
export const getCategories = async () => {
  const response = await api.get('/products/categories');
  return response.data;
};

// Tek ürün getir
export const getProduct = async (id) => {
  const response = await api.get(`/products/${id}`);
  return response.data;
};

// Yeni ürün ekle
export const createProduct = async (productData) => {
  const response = await api.post('/products', productData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data;
};

// Ürün güncelle
export const updateProduct = async (id, productData) => {
  const response = await api.put(`/products/${id}`, productData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data;
};

// Ürün sil
export const deleteProduct = async (id) => {
  const response = await api.delete(`/products/${id}`);
  return response.data;
};

// ===== STOK API =====

// Stok giriş
export const stockIn = async (data) => {
  const response = await api.post('/stock/in', data);
  return response.data;
};

// Stok çıkış
export const stockOut = async (data) => {
  const response = await api.post('/stock/out', data);
  return response.data;
};

// Stok hareketlerini getir
export const getMovements = async (params = {}) => {
  const response = await api.get('/stock/movements', { params });
  return response.data;
};

// ===== BARKOD API =====

// Barkod ile ürün sorgula
export const lookupBarcode = async (barcode) => {
  const response = await api.get(`/barcode/${barcode}`);
  return response.data;
};

export default api;
