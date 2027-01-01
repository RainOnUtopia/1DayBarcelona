// Mapa: Leaflet + teselas de OpenStreetMap, con un fondo esquemático propio que funciona sin conexión.
import { ico } from './icons.js';
import { store } from './store.js';
import { quieto } from './motion.js';
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const inside = (pt, poly) => { let o = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [c, d] = poly[j]; if ((b > pt[1]) !== (d > pt[1]) && pt[0] < (c - a) * (pt[1] - b) / (d - b) + a) o = !o; } return o; };
export const metres = (a, b) => L.latLng(a).distanceTo(L.latLng(b));

export function createMap(data, base, onPick) {
  const map = L.map('map', { zoomControl: false, attributionControl: true, minZoom: 13, maxZoom: 19, maxBounds: [[41.355, 2.125], [41.427, 2.226]], renderer: L.canvas({ padding: .6 }) });
  L.control.zoom({ position: 'topleft', zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' }).addTo(map);
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  // Fondo esquemático (va debajo de las teselas)
  const pane = map.createPane('base'); pane.style.zIndex = 150; const renderer = L.canvas({ pane: 'base', padding: .6 });
  const colores = () => { const dark = matchMedia('(prefers-color-scheme: dark)').matches && document.documentElement.dataset.theme !== 'light' || document.documentElement.dataset.theme === 'dark'; return dark ? { land: '#1B2927', a: '#253936', b: '#2B413D', g: '#245240' } : { land: '#FFFFFF', a: '#E9E6F3', b: '#F0EEF8', g: '#CDE6D2' }; }, fondo = [], capa = (ps, tono) => { const l = L.polygon(ps, { renderer, pane: 'base', stroke: false, fillColor: colores()[tono], fillOpacity: 1, interactive: false }).addTo(map); fondo.push([l, tono]); };
  const park = ['ciutadella', 'cascada'].map(id => data.places.find(p => p.id === id)).map(p => [p.lat, p.lon]);
  capa(base.land, 'land');
  base.blocks.forEach((b, i) => capa(b, park.some(p => inside(p, b)) ? 'g' : i % 3 ? 'a' : 'b'));
  map.attributionControl.addAttribution('Fondo: Ajuntament de Barcelona (CC BY)').addAttribution('Ruta: OSRM');
  // Teselas
  const note = document.querySelector('.map-note'); let ok = 0, bad = 0, drawn = false;
  const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' });
  const say = t => { note.textContent = t; note.hidden = !t; };
  tiles.on('tileload', () => { ok++; if (ok === 1) say(''); });
  tiles.on('tileerror', () => { bad++; if (!ok && bad === 3) { say('El callejero no está disponible ahora. Se muestra el plano ilustrado, sin nombres de calles.'); setTimeout(() => say(''), 7000); } });
  tiles.addTo(map);
  // Línea de ruta, coloreada por tramos
  const line = data.route.line, legs = data.places.map(p => p.next_leg_m).filter(x => x != null), cuts = [[line[0]]]; let acc = 0, k = 0, lim = legs[0];
  for (let i = 1; i < line.length; i++) { acc += metres(line[i - 1], line[i]); cuts[k].push(line[i]); if (acc >= lim - 1 && k < legs.length - 1) { k++; lim += legs[k]; cuts[k] = [line[i]]; } }
  L.polyline(line, { color: '#fff', weight: 9, opacity: .95, interactive: false }).addTo(map);
  cuts.map((c, i) => [c, i]).reverse().forEach(([c, i]) => L.polyline(c, { color: css('--' + (data.places[i + 1] || data.places[i]).zone), weight: 5, interactive: false }).addTo(map));
  // Puntos cercanos
  [...data.extras, ...data.places.flatMap(p => p.on_the_way).filter(x => x.lat)].forEach(x => L.marker([x.lat, x.lon], { icon: L.divIcon({ className: 'extra', iconSize: [30, 30] }), title: x.name || x.title, alt: x.name || x.title, zIndexOffset: -500 }).addTo(map).on('click', () => onPick(null, x)));
  // Estación de vuelta
  L.marker([data.end.lat, data.end.lon], { icon: L.divIcon({ className: 'fin', iconSize: [40, 40], html: ico('tren') }), title: data.end.name, alt: data.end.name }).addTo(map).on('click', () => onPick(null, data.end));
  // Paradas
  const pins = data.places.map(p => {
    const m = L.marker([p.lat, p.lon], { title: `${p.order}. ${p.name}`, alt: `Parada ${p.order}: ${p.name}`, keyboard: true }).on('click', () => onPick(p)); m.place = p; m.tie = L.polyline([], { color: '#14211F', weight: 2, interactive: false }).addTo(map); return m;
  });
  let active = null, shown = new Set(data.places.map(p => p.id));
  const draw = () => pins.forEach(m => {
    const p = m.place, on = p.id === active, s = on ? 50 : 44;
    m.setIcon(L.divIcon({ className: `pin${store.has('visited', p.id) ? ' v' : ''}${on ? ' on' : ''}`, iconSize: [s, s], html: `<i data-z="${p.zone}"><b>${p.order}</b></i><span class="k" data-z="${p.zone}">${ico(p.kind)}</span>` }));
    m.setZIndexOffset(on ? 1000 : 0); const vis = shown.has(p.id); vis ? m.addTo(map) : m.remove(); m.tie.setStyle({ opacity: vis ? 1 : 0 });
  });
  // Separa los marcadores que quedarían superpuestos, con una línea hasta su posición real
  const spread = () => {
    const pts = pins.filter(m => shown.has(m.place.id)).map(m => { const t = map.latLngToLayerPoint([m.place.lat, m.place.lon]); return { m, t, x: t.x, y: t.y }; }), D = 41;
    for (let n = 0; n < 60; n++) for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) { let dx = pts[b].x - pts[a].x, dy = pts[b].y - pts[a].y, d = Math.hypot(dx, dy); if (d < D) { if (d < .5) { dx = 1; dy = a % 2 ? 1 : -1; d = 1.4; } const s = (D - d) / 2 / d; pts[a].x -= dx * s; pts[a].y -= dy * s; pts[b].x += dx * s; pts[b].y += dy * s; } }
    pts.forEach(({ m, t, x, y }) => { const q = map.layerPointToLatLng([x, y]), far = Math.hypot(x - t.x, y - t.y) > 5; m.setLatLng(far ? q : [m.place.lat, m.place.lon]); m.tie.setLatLngs(far ? [[m.place.lat, m.place.lon], q] : []); });
  };
  map.on('zoomend', spread); draw();
  const fitRoute = () => map.fitBounds(L.latLngBounds([...data.places, data.end].map(p => [p.lat, p.lon])), { paddingTopLeft: [24, map.getSize().y > 640 ? 180 : 30], paddingBottomRight: [24, 30], animate: false });
  fitRoute(); spread();
  let me = null;
  return {
    map, tema() { const c = colores(); fondo.forEach(([l, t]) => l.setStyle({ fillColor: c[t] })); }, fitRoute, refresh: () => { draw(); spread(); },
    resize() { map.invalidateSize({ animate: false }); if (!drawn && map.getSize().x) { drawn = true; fitRoute(); spread(); } },
    filter(ids) { shown = new Set(ids); draw(); spread(); },
    zone(z) { const b = data.places.filter(p => p.zone === z).map(p => [p.lat, p.lon]); map.fitBounds(L.latLngBounds(b), { padding: [60, 70], maxZoom: 17, animate: false }); },
    select(id, move = true) { active = id; draw(); const p = data.places.find(x => x.id === id); if (p && move && map.getSize().x) quieto() ? map.setView([p.lat, p.lon], Math.max(map.getZoom(), 17), { animate: false }) : map.flyTo([p.lat, p.lon], Math.max(map.getZoom(), 17), { duration: .9 }); },
    reveal(id) { const p = data.places.find(x => x.id === id), y = map.latLngToContainerPoint([p.lat, p.lon]).y, h = map.getSize().y; if (y > h - 260) map.panBy([0, y - h * .4], { animate: !quieto() }); },
    illustrated(on) { on ? tiles.remove() : tiles.addTo(map); if (on) say(''); },
    locate: () => new Promise((res, rej) => { if (!navigator.geolocation) return rej({ code: 2 }); navigator.geolocation.getCurrentPosition(g => { const q = [g.coords.latitude, g.coords.longitude]; me?.remove(); me = L.marker(q, { icon: L.divIcon({ className: 'yo', iconSize: [34, 34] }), title: 'Tu ubicación', alt: 'Tu ubicación', zIndexOffset: 1500 }).addTo(map); const near = metres(q, [41.39, 2.17]) < 6000; if (near) map.setView(q, 17, { animate: false }); res({ pos: q, near }); }, rej, { enableHighAccuracy: true, timeout: 12000, maximumAge: 15000 }); })
  };
}
