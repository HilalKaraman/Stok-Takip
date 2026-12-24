const money = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' });
const compactMoney = new Intl.NumberFormat('tr-TR', { notation: 'compact', maximumFractionDigits: 1 });
const dateTime = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });
const shortDay = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' });

export const formatMoney = (value) => money.format(value ?? 0);
export const formatCompact = (value) => compactMoney.format(value ?? 0);
export const formatDate = (value) => dateTime.format(new Date(value));
export const formatDay = (isoDay) => shortDay.format(new Date(`${isoDay}T12:00:00`));
export const formValues = (form) => Object.fromEntries(new FormData(form));

export function shiftDay(isoDay, days) {
  const date = new Date(`${isoDay}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
