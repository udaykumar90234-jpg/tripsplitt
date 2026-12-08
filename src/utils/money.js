// All money is stored as INTEGER minor units (paise / cents). Never floats.
export function toMinor(value) {
  const s = String(value ?? '').trim();
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return NaN;
  const [whole, frac = ''] = s.split('.');
  return parseInt(whole, 10) * 100 + parseInt((frac + '00').slice(0, 2), 10);
}
export const fromMinor = (minor) => (minor / 100).toFixed(2);
export function formatMoney(minor, currency = 'INR') {
  const locale = currency === 'INR' ? 'en-IN' : currency === 'GBP' ? 'en-GB' : 'en-US';
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format((minor ?? 0) / 100);
}
export const formatSigned = (minor, currency) =>
  `${minor > 0 ? '+' : minor < 0 ? '-' : ''}${formatMoney(Math.abs(minor), currency)}`;
