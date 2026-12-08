// Free geocoding: a small built-in city table first, then OpenStreetMap Nominatim (no API key).
const KNOWN = {
  delhi: [28.6139, 77.209], 'new delhi': [28.6139, 77.209], jaipur: [26.9124, 75.7873], ajmer: [26.4499, 74.6399],
  pushkar: [26.4897, 74.5511], udaipur: [24.5854, 73.7125], jodhpur: [26.2389, 73.0243], jaisalmer: [26.9157, 70.9083],
  agra: [27.1767, 78.0081], mumbai: [19.076, 72.8777], goa: [15.2993, 74.124], bengaluru: [12.9716, 77.5946],
  bangalore: [12.9716, 77.5946], chennai: [13.0827, 80.2707], kolkata: [22.5726, 88.3639], hyderabad: [17.385, 78.4867],
  manali: [32.2396, 77.1887], shimla: [31.1048, 77.1734], varanasi: [25.3176, 82.9739], kochi: [9.9312, 76.2673],
  pune: [18.5204, 73.8567], ahmedabad: [23.0225, 72.5714], lucknow: [26.8467, 80.9462], amritsar: [31.634, 74.8723],
  rishikesh: [30.0869, 78.2676], london: [51.5072, -0.1276], paris: [48.8566, 2.3522], 'new york': [40.7128, -74.006],
  dubai: [25.2048, 55.2708], singapore: [1.3521, 103.8198],
};
export function knownCoords(name) {
  const k = KNOWN[String(name || '').trim().toLowerCase()];
  return k ? { lat: k[0], lng: k[1] } : null;
}
export async function geocode(name) {
  const known = knownCoords(name);
  if (known) return known;
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 4000);
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(name)}`, { signal: ctl.signal });
    clearTimeout(timer);
    const json = await res.json();
    if (json[0]) return { lat: Number(json[0].lat), lng: Number(json[0].lon) };
  } catch {
    /* offline or blocked: the stop is simply shown without a map pin */
  }
  return { lat: null, lng: null };
}
