export const CURRENCIES = [
  { code: 'INR', label: 'Indian Rupee (INR)' },
  { code: 'USD', label: 'US Dollar (USD)' },
  { code: 'EUR', label: 'Euro (EUR)' },
  { code: 'GBP', label: 'British Pound (GBP)' },
];
export const CATEGORIES = [
  { id: 'stay', label: 'Stay', color: '#6366f1' },
  { id: 'food', label: 'Food', color: '#f97316' },
  { id: 'transport', label: 'Transport', color: '#14b8a6' },
  { id: 'activities', label: 'Activities', color: '#a855f7' },
  { id: 'shopping', label: 'Shopping', color: '#ec4899' },
  { id: 'other', label: 'Other', color: '#64748b' },
];
export const TRAVEL_MODES = [
  { id: 'car', label: 'Car / Cab', color: '#f97316' },
  { id: 'bus', label: 'Bus', color: '#14b8a6' },
  { id: 'train', label: 'Train', color: '#6366f1' },
  { id: 'flight', label: 'Flight', color: '#ec4899' },
  { id: 'bike', label: 'Bike / Two-wheeler', color: '#eab308' },
  { id: 'walk', label: 'Walking', color: '#22c55e' },
];
export const FIXED_KINDS = ['Hotel booking', 'Cab booking', 'Rental', 'Tickets', 'Other booking'];
export const catLabel = (id) => CATEGORIES.find((c) => c.id === id)?.label ?? id;
export const modeLabel = (id) => TRAVEL_MODES.find((m) => m.id === id)?.label ?? id;
