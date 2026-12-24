export const PAYMENT_LABELS = { nakit: 'Nakit', kart: 'Kart', havale: 'Havale / EFT', veresiye: 'Veresiye' };
export const KIND_LABELS = { satis: 'Satış', servis: 'Servis' };
export const STATUS = {
  teklif: { label: 'Teklif', tone: 'info' },
  acik: { label: 'Açık', tone: 'warning' },
  beklemede: { label: 'Parça bekliyor', tone: 'danger' },
  tamamlandi: { label: 'Tamamlandı', tone: 'success' },
  iptal: { label: 'İptal', tone: 'muted' },
};
export const MOVEMENT_LABELS = {
  giris: 'Giriş', cikis: 'Çıkış', transfer: 'Transfer', sayim: 'Sayım', satis: 'Satış', iade: 'İade',
};
export const MIN_PASSWORD_LENGTH = 8;
export const VAT_RATES = [0, 1, 10, 20];
export const DEFAULT_VAT_RATE = 20;
