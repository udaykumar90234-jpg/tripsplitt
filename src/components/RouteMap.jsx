import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { TRAVEL_MODES } from '../utils/constants.js';

const esc = (t) => String(t).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const colorOf = (mode) => TRAVEL_MODES.find((m) => m.id === mode)?.color ?? '#6366f1';

/** Interactive OpenStreetMap map. Lines are straight lines between stops (not road routes). */
export default function RouteMap({ stops }) {
  const el = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);

  useEffect(() => {
    map.current = L.map(el.current, { scrollWheelZoom: false }).setView([22, 79], 4);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap contributors', maxZoom: 18 }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => map.current.remove();
  }, []);

  useEffect(() => {
    layer.current.clearLayers();
    const pts = [];
    stops.forEach((s, i) => {
      if (s.lat == null || s.lng == null) return;
      const prev = stops[i - 1];
      if (prev && prev.lat != null) L.polyline([[prev.lat, prev.lng], [s.lat, s.lng]], { color: colorOf(s.travelMode), weight: 4, opacity: 0.85, dashArray: s.travelMode === 'flight' ? '8 8' : null }).addTo(layer.current);
      L.marker([s.lat, s.lng], { icon: L.divIcon({ className: '', html: `<div class="pin">${i + 1}</div>`, iconSize: [28, 28], iconAnchor: [14, 14] }) })
        .bindPopup(`<b>${esc(s.name)}</b>`)
        .addTo(layer.current);
      pts.push([s.lat, s.lng]);
    });
    if (pts.length > 1) map.current.fitBounds(pts, { padding: [40, 40] });
    else if (pts.length === 1) map.current.setView(pts[0], 8);
  }, [stops]);

  return <div ref={el} className="h-72 w-full rounded-2xl border border-slate-200 sm:h-96 lg:h-[32rem]" />;
}
