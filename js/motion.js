// Movimiento: transiciones entre pantallas, trencadís al completar y respeto a «reducir movimiento».
export const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Cambia de pantalla con la View Transitions API; donde no existe, cambia sin animación.
export function cambiar(pintar, despues = () => {}) {
  if (!document.startViewTransition || quieto() || document.hidden) { pintar(); despues(); return; }
  const t = document.startViewTransition(pintar);
  t.ready.catch(() => {}); t.finished.then(despues, despues);
}

// Trozos de azulejo que saltan desde un punto, como un trencadís.
const COLORES = ['#FF7D50', '#9C8CE8', '#DAD3F6', '#1F7A6C', '#FFD9C8', '#5A49C0'];
const CORTES = ['polygon(30% 0,100% 18%,78% 100%,0 74%)', 'polygon(0 10%,90% 0,100% 80%,35% 100%)', 'polygon(50% 0,100% 60%,20% 100%)', 'polygon(12% 0,100% 30%,70% 100%,0 60%)'];
export function trencadis(el, n = 16) {
  if (quieto() || !el) return;
  const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, capa = document.createElement('div');
  capa.className = 'trencadis'; capa.setAttribute('aria-hidden', 'true'); document.body.append(capa);
  const fin = Array.from({ length: n }, (_, i) => {
    const s = document.createElement('i'), a = Math.PI * 2 * i / n + Math.random() * .5, d = 50 + Math.random() * (n > 30 ? 260 : 90), t = 9 + Math.random() * 13, dx = Math.cos(a) * d, dy = Math.sin(a) * d - 30;
    s.style.cssText = `left:${x}px;top:${y}px;width:${t}px;height:${t}px;background:${COLORES[i % COLORES.length]};clip-path:${CORTES[i % CORTES.length]}`; capa.append(s);
    return s.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: `translate(${dx}px,${dy}px) rotate(${a * 90}deg)`, opacity: 1, offset: .45, easing: 'ease-in' }, { transform: `translate(${dx * 1.15}px,${dy + 130}px) rotate(${a * 190}deg)`, opacity: 0 }], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'forwards' }).finished;
  });
  Promise.allSettled(fin).then(() => capa.remove());
}

// Plano de la ruta para la portada: manzanas reales y un trazo por tramo.
export function plano(data, base) {
  const line = data.route.line, k = Math.cos(41.39 * Math.PI / 180), la = line.map(p => p[0]), lo = line.map(p => p[1]), W = 600, m = .0021;
  const x0 = Math.min(...lo) - m * 1.3, x1 = Math.max(...lo) + m * 1.3, y0 = Math.min(...la) - m, y1 = Math.max(...la) + m, e = W / ((x1 - x0) * k), H = Math.round((y1 - y0) * e);
  const xy = ([a, b]) => [((b - x0) * k * e).toFixed(1), ((y1 - a) * e).toFixed(1)], d = ps => 'M' + ps.map(p => xy(p).join(' ')).join('L');
  const dentro = b => b.some(([a, c]) => a > y0 && a < y1 && c > x0 && c < x1);
  const largo = (a, b) => Math.hypot((a[0] - b[0]) * 111195, (a[1] - b[1]) * 111195 * k);
  const corte = {}; let acc = 0; data.places.forEach(p => { corte[p.zone] ??= acc; acc += p.next_leg_m || 0; });
  const zs = data.zones.map(z => z.id), seg = Object.fromEntries(zs.map(z => [z, []])); acc = 0; let i = 0;
  line.forEach((p, j) => { if (j) acc += largo(line[j - 1], p); seg[zs[i]].push(p); if (i < zs.length - 1 && acc >= corte[zs[i + 1]]) { i++; seg[zs[i]].push(p); } });
  return `<svg class="plano" viewBox="0 0 ${W} ${H}" role="img" aria-label="Plano del recorrido: del Eixample baja por La Rambla al Barri Gòtic y al puerto, sube por la Ciutadella hasta la Sagrada Família y termina en la estación del Clot">
    <path class="calles" d="${base.blocks.filter(dentro).map(b => d(b) + 'Z').join('')}"/><path class="guia-l" d="${d(line)}"/>
    ${zs.map((z, j) => `<path class="tr" data-tr="${z}" style="--i:${j}" pathLength="1" d="${d(seg[z])}"/>`).join('')}
    ${data.places.map(p => { const [x, y] = xy([p.lat, p.lon]); return `<circle class="pt" data-tr="${p.zone}" style="--i:${zs.indexOf(p.zone)}" cx="${x}" cy="${y}" r="6"/>`; }).join('')}${(([x, y]) => `<rect class="pt" data-tr="final" style="--i:${zs.length - 1}" x="${x - 7}" y="${y - 7}" width="14" height="14"/>`)(xy([data.end.lat, data.end.lon]))}</svg>`;
}
