import { scene as dibujo } from './illustrations.js';
import { ico } from './icons.js';
import { store } from './store.js';
import { audio } from './audio.js';
import { createMap, metres } from './map.js';
import { cambiar, trencadis, plano, quieto } from './motion.js';

const $ = (s, r = document) => r.querySelector(s), main = $('main');
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const km = m => m >= 1000 ? (m / 1000).toFixed(1).replace('.', ',') + '\u00a0km' : Math.round(m / 10) * 10 + '\u00a0m';
const mins = m => m < 60 ? `${Math.round(m)}\u00a0min` : `${Math.floor(m / 60)}\u00a0h${Math.round(m % 60) ? '\u00a0' + Math.round(m % 60) + '\u00a0min' : ''}`;
const num = n => String(n).replace('.', ',');
const slug = id => 'parada-' + id.replace(/_/g, '-');
const plain = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const json = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.json(); };
const TABS = [['mapa', 'Mapa'], ['paradas', 'Paradas'], ['progreso', 'Progreso']];
let data, base, mapaRuta, M, me = null, installEvent = null, filtro = { q: '', kind: 'todas' }, illustrated = false;
const TIPO = { historia: 'Historia', leyenda: 'Leyenda', misterio: 'Misterio' };
// Lo que viene después de una parada: la siguiente o, tras la última, la estación de vuelta
const haciaDonde = p => data.places[p.order]?.name || data.end.name.replace('Estación', 'la estación');
// «De camino» se escucha como una pista propia: su id es «camino:» y la parada de la que se sale.
const stop = id => data.places.find(p => p.id === id);
const P = id => { if (!id?.startsWith('camino:')) return stop(id); const p = stop(id.slice(7)); return { id, base: p.id, name: 'De camino a ' + haciaDonde(p), narration: p.on_the_way.map(x => `${x.title}. ${x.text}`) }; };
const conLeyenda = p => p.legends.length || p.on_the_way.some(x => x.kind === 'leyenda');
const zoneName = z => data.zones.find(x => x.id === z).name;
// Continúa después de la última parada vista, para no volver a las que se han saltado; si no queda ninguna delante, la primera pendiente
const nextPending = () => { const f = data.places.filter(p => !store.has('visited', p.id)), u = Math.max(0, ...data.places.filter(p => store.has('visited', p.id)).map(p => p.order)); return f.find(p => p.order > u) || f[0]; };

function toast(t, accion) {
  const el = $('.toast'); el.innerHTML = `<span>${esc(t)}</span>${accion ? `<button type="button" ${accion.play ? `data-play="${accion.play}"` : 'data-recargar'} class="t-btn">${esc(accion.texto)}</button>` : ''}`;
  el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), accion ? accion.play ? 9000 : 30000 : 3400);
}
const nav = p => ({ google: `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}&travelmode=walking`, apple: `https://maps.apple.com/?daddr=${p.lat},${p.lon}&dirflg=w`, osm: `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=18/${p.lat}/${p.lon}` });
const away = p => me ? `A unos ${km(metres(me, [p.lat, p.lon]))} en línea recta de tu última ubicación. ` : '';

// Foto real de la parada; si no hay o falla la carga, la ilustración.
const img = (p, big = false, alt = '') => p.photo ? `<img class="scene" src="${big ? p.photo.file : p.photo.thumb}" alt="${esc(alt)}" ${big ? `width="${p.photo.w}" height="${p.photo.h}" style="object-position:${p.photo.position}"` : 'width="420" height="420" loading="lazy"'} data-fallback="${p.id}">` : dibujo(p, !!alt);
document.addEventListener('error', e => { const id = e.target.dataset?.fallback; if (id) e.target.outerHTML = dibujo(P(id), !!e.target.alt); }, true);
const credito = f => `Foto: <a href="${esc(f.source)}" target="_blank" rel="noopener">${esc(f.author)}</a>, ${esc(f.license)}, Wikimedia Commons`;

/* ---------- Vistas ---------- */
function vInicio() {
  const n = nextPending(), started = store.get('visited').length > 0;
  return `<section class="hero"><div class="hero-t"><h1>Barcelona, paso a paso</h1>
    <p>Una guía para leer o escuchar en familia: historias cortas, leyendas y rincones que casi nadie mira, de Passeig de Gràcia a la Sagrada Família.</p>
    <a class="btn sol" href="#${n ? slug(n.id) : 'progreso'}">${ico('play')}${!n ? 'Ver la ruta completada' : started ? 'Seguir en ' + esc(n.name) : 'Empezar ruta'}</a>
    <ul class="datos"><li><b>${data.places.length}</b>paradas</li><li><b>${num((data.total_distance_m / 1000).toFixed(1))}</b>km a pie</li><li><b>${data.places.reduce((a, p) => a + p.on_the_way.length, 0)}</b>historias de camino</li><li><b>7</b>horas con calma</li></ul></div><div class="mosaico" aria-hidden="true">${['sagrada_familia', 'casa_batllo', 'arc_triomphe', 'la_pedrera', 'catedral', 'boqueria', 'santa_maria_mar', 'cascada', 'casa_amatller', 'pont_bisbe', 'fossar_moreres'].map((id, i) => `<a tabindex="-1" href="#${slug(id)}">${img(P(id), !i)}</a>`).join('')}</div></section>
  <section class="recorrido"><div class="rec-t"><h2>Seis tramos, a vuestro ritmo</h2><p>La ruta entera ocupa un día. También podéis hacer un tramo cada tarde: el progreso se guarda en este móvil.</p></div>${mapaRuta}
    <div class="tramos" tabindex="-1">${data.zones.map(z => { const ps = data.places.filter(p => p.zone === z.id), v = ps.filter(p => store.has('visited', p.id)).length, d = ps.reduce((a, p) => a + (p.next_leg_m || 0), 0), t = ps.reduce((a, p) => a + p.visit_minutes, 0) + d / 70;
      return `<a class="tramo" data-z="${z.id}" href="#${slug(ps[0].id)}">${img(stop({ eixample: 'casa_batllo', rambla: 'boqueria', gotic: 'catedral', mar: 'port_vell', ciutadella: 'arc_triomphe', final: 'sagrada_familia' }[z.id]))}<div><h3>${z.name}</h3><span>${ps.length} paradas, ${km(d)}</span><span>Unos ${mins(Math.round(t / 5) * 5)}</span><span>${v ? `${v} de ${ps.length} visitadas` : 'Empieza en ' + esc(ps[0].name)}</span><div class="barra" aria-hidden="true" style="padding:0;display:block"><i style="width:${v / ps.length * 100}%"></i></div></div></a>`; }).join('')}</div></section>
  <section class="avisos"><div class="band"><h2>Antes de salir</h2><ul>
    <li>${ico('ruta')}<p><b>De tren a tren</b>La ruta empieza al bajar en Passeig de Gràcia, frente a la Casa Batlló, y acaba en la estación El Clot-Aragó. Desde la Sagrada Família son 20 minutos a pie o dos paradas de metro (L2, hasta Clot).</p></li>
    <li>${ico('duda')}<p><b>Parad para mirar el móvil</b>Buscad un sitio seguro, lejos del tráfico y del carril bici.</p></li>
    <li>${ico('memoria')}<p><b>Bajad la voz</b>Iglesias y memoriales forman parte de la ruta. Hay lugares donde murió gente.</p></li>
    <li>${ico('reloj')}<p><b>Comprobad los horarios</b>En invierno anochece pronto y los interiores suelen pedir reserva. Cada ficha enlaza con la web oficial.</p></li>
    <li>${ico('audioguia')}<p><b>Llevad auriculares y batería</b>La voz es la de vuestro móvil. Puede necesitar conexión según el modelo.</p></li></ul></div></section>
  <section class="band"><h2>Instalarla en el móvil</h2><p class="lead">No hace falta ninguna tienda de aplicaciones ni crear una cuenta.</p>
    <button class="btn" id="btn-instalar" type="button" ${installEvent ? '' : 'hidden'}>Instalar ahora</button>
    <details><summary>En Android, con Chrome</summary><ol><li>Abre el menú de tres puntos, arriba a la derecha.</li><li>Toca «Instalar aplicación» o «Añadir a pantalla de inicio».</li><li>Confirma. El icono aparecerá junto a tus otras aplicaciones.</li></ol></details>
    <details><summary>En iPhone, con Safari</summary><ol><li>Toca el botón de compartir, el cuadrado con una flecha hacia arriba.</li><li>Baja y elige «Añadir a pantalla de inicio».</li><li>Toca «Añadir». Ábrela una vez con conexión para que se guarden los textos.</li></ol></details>
    <details><summary>Qué funciona sin conexión</summary><p>Los textos, las fotos, tu progreso y un plano ilustrado de la ciudad. El callejero de OpenStreetMap necesita internet. La voz depende del móvil: conviene probarla antes de salir de casa.</p></details></section>
  <footer class="pie"><div class="band"><h2>Cómo está hecha</h2>
    <p>Cada parada separa los hechos documentados, las interpretaciones y las leyendas, y cita sus fuentes. Contenido revisado el 1 de enero de 2027.</p>
    <p>Mapa: © colaboradores de <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> (ODbL). Plano ilustrado: Ajuntament de Barcelona, CartoBCN (CC BY). Ruta a pie: calculada con OSRM. Coordenadas: Wikimedia y OpenStreetMap. Fotos de Wikimedia Commons, redimensionadas.</p>
    <details><summary>Créditos de las fotos</summary><ul>${data.places.flatMap(p => [p.photo, ...p.detail_photos].filter(Boolean).map(f => `<li>${esc(p.name)}. ${credito(f)}</li>`)).join('')}</ul></details>
    <p>La aplicación no rastrea tu ubicación ni envía datos tuyos. El progreso se queda en este dispositivo.</p></div></footer>`;
}
const filtered = () => data.places.filter(p => {
  const s = store.has('visited', p.id), k = filtro.kind;
  if (k === 'pendientes' ? s : k === 'leyendas' ? !conLeyenda(p) : k === 'favoritas' ? !store.has('fav', p.id) : k !== 'todas' && p.kind !== k) return false;
  return !filtro.q || plain([p.name, p.tagline, p.address, zoneName(p.zone), p.intro, p.narration.join(' '), p.curiosities.join(' '), p.legends.join(' '), ...p.on_the_way.map(x => x.title + ' ' + x.where + ' ' + x.text)].join(' ')).includes(plain(filtro.q));
});
const item = p => `<li><a class="parada" data-z="${p.zone}" href="#${slug(p.id)}"><span class="oct${store.has('visited', p.id) ? ' v' : ''}">${store.has('visited', p.id) ? ico('check') : p.order}</span><span><h3>${esc(p.name)}</h3><p>${esc(data.kinds[p.kind])}, ${p.visit_minutes} min${store.has('visited', p.id) ? ', visitada' : ''}</p></span>${img(p)}</a></li>`;
function listado() {
  const f = filtered();
  if (!f.length) return `<div class="vacio"><h3>Ninguna parada coincide</h3><p>${filtro.kind === 'favoritas' ? 'Marca el corazón en una ficha para guardarla aquí.' : 'Prueba con otra palabra o quita el filtro.'}</p></div>`;
  return data.zones.map(z => { const ps = f.filter(p => p.zone === z.id); return ps.length ? `<div class="zona" data-z="${z.id}"><h2>${z.name}</h2><span>${ps.length === 1 ? '1 parada' : ps.length + ' paradas'}</span></div><ul>${ps.map(item).join('')}</ul>` : ''; }).join('');
}
function vParadas() {
  const ch = [['todas', 'Todas', 'paradas'], ['pendientes', 'Por visitar', 'reloj'], ['favoritas', 'Favoritas', 'fav'], ['leyendas', 'Con leyenda', 'leyenda'], ...Object.entries(data.kinds).map(([k, n]) => [k, n, k])];
  return `<div class="page"><h1>Paradas</h1>${store.get('visited').length && nextPending() ? `<a class="btn sol seguir-en" href="#${slug(nextPending().id)}">${ico('play')}Seguir en ${esc(nextPending().name)}</a>` : ''}<div class="buscar">${ico('buscar')}<input id="q" type="search" placeholder="Busca un lugar, una persona, un dragón…" aria-label="Buscar en las paradas" value="${esc(filtro.q)}" autocomplete="off"></div>
  <div class="chips" role="group" aria-label="Filtrar paradas">${ch.map(([k, n, i]) => `<button class="chip" type="button" data-kind="${k}" aria-pressed="${filtro.kind === k}">${ico(i)}${n}</button>`).join('')}</div><div id="lista" aria-live="polite">${listado()}</div></div>`;
}
const capa = (c, i, t, xs) => xs.length ? `<div class="capa ${c}"><h3>${ico(i)}${t}</h3><ul>${xs.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '';
// Historias cortas entre una parada y la siguiente
const camino = p => p.on_the_way.length ? `<section class="camino"><h2>De camino a ${esc(haciaDonde(p))}</h2><p>${p.on_the_way.length === 1 ? 'Una historia que os queda' : p.on_the_way.length + ' historias que os quedan'} de paso.</p><button class="btn alt" type="button" data-play="camino:${p.id}"></button>
  <div class="leer" data-leer="camino:${p.id}">${p.on_the_way.map((x, k) => `<article class="paso ${x.kind}" data-para="${k}"><p class="tipo">${ico(x.kind)}${TIPO[x.kind]}</p><h3>${esc(x.title)}</h3><p class="donde">${esc(x.where)}</p><p>${esc(x.text)}</p><p class="fte"><a href="${esc(x.source.url)}" target="_blank" rel="noopener">${esc(x.source.title)}</a>, ${esc(x.source.author)}</p></article>`).join('')}</div></section>` : '';
const leyendas = p => p.legends.length ? `<section>${capa('l', 'leyenda', p.legends.length > 1 ? 'Leyendas' : 'Leyenda', p.legends)}</section>` : '';
const leer = p => `<div class="leer" data-leer="${p.id}">${p.narration.map((t, k) => `<p data-para="${k}">${esc(t)}</p>`).join('')}</div>`;
function vFicha(p) {
  const v = store.has('visited', p.id), f = store.has('fav', p.id), prev = data.places[p.order - 2], next = data.places[p.order], n = nav(p), near = data.extras.filter(x => x.near === p.id);
  return `<article class="ficha" data-z="${p.zone}"><header class="cab">${p.photo ? `<button class="ver" type="button" data-foto="-1" aria-label="Ver la foto completa de ${esc(p.name)}">${img(p, true, 'Foto de ' + p.name)}</button>` : dibujo(p)}<div class="cab-t"><a class="volver" href="#paradas">${ico('ant')}Paradas</a><h1>${esc(p.name)}</h1><p class="tag">${esc(p.tagline)}</p>
    <ul class="meta"><li>${ico('ruta')}Parada ${p.order} de ${data.places.length}</li><li>${ico(p.kind)}${data.kinds[p.kind]}</li><li>${ico('reloj')}${p.visit_minutes} min de visita</li></ul><div class="tira" aria-hidden="true">${data.places.map(x => `<i data-z="${x.zone}" class="${x.id === p.id ? 'aqui' : store.has('visited', x.id) ? 'v' : ''}"></i>`).join('')}</div>${p.photo ? `<p class="cred">${credito(p.photo)}</p>` : ''}</div></header>
  <div class="cuerpo"><div class="acciones"><button class="btn ancho" type="button" data-play="${p.id}"></button>
    <button class="btn alt${v ? ' hecho' : ''}" type="button" data-visit="${p.id}" aria-pressed="${v}">${ico('check')}${v ? 'Vista' : 'Marcar vista'}</button>
    <button class="btn alt" type="button" data-fav="${p.id}" aria-pressed="${f}">${ico(f ? 'favon' : 'fav')}${f ? 'Guardada' : 'Guardar'}</button>
    <button class="btn alt" type="button" data-compartir="${p.id}">${ico('compartir')}Compartir</button></div>
  <p class="intro">${esc(p.intro)}</p>
  ${leer(p)}${leyendas(p)}
  <section><h2>Curiosidades</h2><ul class="curio">${p.curiosities.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>
  <section><h2>Qué mirar</h2><p>Marcad lo que vayáis encontrando.</p><ul class="mirar">${p.look_for.map((x, k) => `<li><label><input type="checkbox" data-found="${p.id}:${k}" ${store.has('found', p.id + ':' + k) ? 'checked' : ''}><span><b>${esc(x.title)}</b>${esc(x.text)}</span></label></li>`).join('')}</ul>${p.detail_photos.map((f, k) => `<figure class="detalle"><button class="ver" type="button" data-foto="${k}" aria-label="Ampliar: ${esc(f.caption)}"><img src="${f.file}" alt="${esc(f.caption)}" width="${f.w}" height="${f.h}" loading="lazy"></button><figcaption>${esc(f.caption)}<small>${credito(f)}</small></figcaption></figure>`).join('')}</section>
  ${p.id === 'sagrada_familia' ? cuadro() : ''}
  ${camino(p)}
  <section><h2>Para saber más</h2><details><summary>Fechas clave</summary><ol class="crono">${p.history.map(h => `<li><b>${esc(h.date)}</b><span>${esc(h.text)}</span></li>`).join('')}</ol></details>
  ${p.interpretations.length + p.doubts.length ? `<details><summary>Interpretaciones y dudas</summary>${capa('i', 'idea', 'Interpretación', p.interpretations)}${capa('d', 'duda', 'Dudas y correcciones', p.doubts)}</details>` : ''}
  <details><summary>Fuentes</summary><ul class="fuentes">${p.sources.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a><span>${esc(s.author)}. Consulta: 1 de enero de 2027</span></li>`).join('')}</ul></details></section>
  ${near.length ? `<section><h2>A un paso</h2><ul class="curio">${near.map(x => `<li><b>${esc(x.name)}.</b> ${esc(x.text)} <a href="${nav(x).google}" target="_blank" rel="noopener">Cómo llegar</a></li>`).join('')}</ul></section>` : ''}
  <section><h2>Para la visita</h2><div class="practica"><p>${esc(p.address)}. ${away(p)}</p><p>${esc(p.practical.access)}</p><p>${esc(p.practical.hours)}${p.practical.url ? ` <a href="${p.practical.url}" target="_blank" rel="noopener">Web oficial</a>` : ''}</p><p>Última comprobación: 1 de enero de 2027.</p></div>
    <div class="row" style="margin-top:12px"><a class="btn" href="${n.google}" target="_blank" rel="noopener">${ico('ir')}Cómo llegar</a><button class="btn alt" type="button" data-onmap="${p.id}">${ico('mapa')}Ver en el mapa</button></div><p class="otras">Abrir en <a href="${n.apple}" target="_blank" rel="noopener">Apple Maps</a> o <a href="${n.osm}" target="_blank" rel="noopener">OpenStreetMap</a></p></section>
  <section class="seguir"><h2>${next ? 'Siguiente parada' : 'De vuelta al tren'}</h2><p>${next ? `${esc(next.name)}, a ${km(p.next_leg_m)} (${mins(Math.max(1, p.next_leg_m / 70))} caminando).` : `${esc(data.end.name)}, a ${km(p.next_leg_m)} (${mins(p.next_leg_m / 70)} caminando). También llega el metro L2: dos paradas, hasta Clot.`}</p>${next ? '' : `
    <a class="btn alt" style="margin-bottom:10px" href="${nav(data.end).google}" target="_blank" rel="noopener">${ico('ir')}Cómo llegar a la estación</a>`}
    <button class="btn" type="button" data-done="${p.id}">${ico('check')}${next ? 'Hecho, ir a la siguiente' : 'Terminar la ruta'}</button>
    <nav class="pn" aria-label="Otras paradas">${prev ? `<a href="#${slug(prev.id)}">${ico('ant')}Anterior</a>` : '<span></span>'}${next ? `<a href="#${slug(next.id)}">Saltar esta${ico('sig')}</a>` : ''}</nav></section></div></article>`;
}
const MAGIC = [1, 14, 14, 4, 11, 7, 6, 9, 8, 10, 10, 5, 13, 2, 3, 15];
const cuadro = () => `<section><h2>Juego: sumar 33</h2><p>Estos son los números de la fachada de la Pasión. Toca casillas y busca combinaciones que sumen 33. Hay muchas más que las filas y las columnas.</p><div class="cuadro" role="group" aria-label="Cuadrado de números">${MAGIC.map((n, i) => `<button class="celda" type="button" data-cell="${i}" aria-pressed="false">${n}</button>`).join('')}</div><p class="suma" role="status">Suma: 0</p></section>`;
function vProgreso() {
  const v = store.get('visited').filter(P), d = data.places.reduce((a, p) => a + (store.has('visited', p.id) ? p.next_leg_m || 0 : 0), 0), fav = data.places.filter(p => store.has('fav', p.id)), tot = data.places.reduce((a, p) => a + p.look_for.length, 0), n = nextPending();
  return `<div class="page"><h1>Tu Eixample</h1><p>Cada parada es una manzana. Se llena de color cuando la visitas.</p>
  <div class="manzanas">${data.places.map((p, i) => { const s = store.has('visited', p.id); return `<a class="manzana${s ? ' v' : ''}" style="--i:${i}" data-z="${p.zone}" href="#${slug(p.id)}" aria-label="${p.order}. ${esc(p.name)}${s ? ', visitada' : ''}">${s ? ico(p.kind) : p.order}</a>`; }).join('')}</div>
  <ul class="cifras"><li><b>${v.length}</b>de ${data.places.length} paradas</li><li><b>${num((d / 1000).toFixed(1))}</b>km recorridos</li><li><b>${store.get('found').length}</b>de ${tot} detalles encontrados</li></ul>
  ${n ? `<p>Os quedan ${data.places.length - v.length} paradas y ${km(data.total_distance_m - d)}, unas ${mins(Math.round(data.places.reduce((a, p) => a + (store.has('visited', p.id) ? 0 : p.visit_minutes + (p.next_leg_m || 0) / 70), 0) / 15) * 15)} con calma.</p>` : ''}
  ${n ? `<a class="btn" style="margin:12px 0 30px" href="#${slug(n.id)}">${ico('play')}${v.length ? 'Seguir' : 'Empezar'} en ${esc(n.name)}</a>` : '<div class="vacio" style="margin:12px 0 30px"><h3>Ruta completada</h3><p>Habéis recorrido Barcelona de punta a punta. Enhorabuena.</p></div>'}
  <h2 style="margin-bottom:8px">Favoritas</h2>${fav.length ? `<ul>${fav.map(item).join('')}</ul>` : '<div class="vacio"><p>Todavía no hay ninguna. Abre una ficha y toca «Guardar».</p></div>'}
  <div style="margin-top:34px"><button class="btn alt" type="button" id="btn-borrar">Borrar el progreso</button></div></div>`;
}

/* ---------- Navegación ---------- */
let antes = null, listaY = 0;
// Cambio de pantalla: la foto de la lista se convierte en la foto de la ficha, y al volver, al revés.
function route() {
  const h = location.hash.slice(1) || 'inicio'; if (h === 'contenido') return;
  if (h === 'audioguia') { location.replace('#' + slug((nextPending() || data.places[0]).id)); return; } // enlaces de versiones anteriores
  if (antes === null) { render(); antes = h; return; }
  const de = antes; if (de === 'paradas') listaY = scrollY; antes = h;
  const mini = h => [...main.querySelectorAll('a.parada,a.tramo,.mosaico a')].find(a => a.hash === '#' + h)?.querySelector('.scene');
  if (h.startsWith('parada-') && !de.startsWith('parada-')) { const m = mini(h); if (m) m.style.viewTransitionName = 'foto'; }
  let vuelta;
  cambiar(() => { render(); if (h === 'paradas' && de.startsWith('parada-')) scrollTo(0, listaY); if (h === 'paradas' || h === 'inicio') { vuelta = mini(de); if (vuelta) vuelta.style.viewTransitionName = 'foto'; } main.focus({ preventScroll: true }); }, () => { if (vuelta) vuelta.style.viewTransitionName = ''; });
}
function render() {
  const h = location.hash.slice(1) || 'inicio';
  const p = h.startsWith('parada-') && data.places.find(x => slug(x.id) === h), view = p ? 'ficha' : ['mapa', 'paradas', 'progreso'].includes(h) ? h : 'inicio', wide = matchMedia('(min-width:960px)').matches;
  document.body.dataset.view = view;
  main.innerHTML = p ? vFicha(p) : view === 'paradas' || view === 'mapa' ? vParadas() : view === 'progreso' ? vProgreso() : vInicio();
  if (view === 'mapa' && !wide) main.innerHTML = '';
  document.title = (p ? p.name + ' | ' : view !== 'inicio' ? TABS.find(t => t[0] === view)[1] + ' | ' : '') + 'Barcelona, paso a paso';
  document.querySelectorAll('.tabs a').forEach(a => { const on = a.hash === '#' + (p ? 'paradas' : view); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  scrollTo({ top: 0, behavior: 'instant' }); paintAudio(); if (view === 'inicio') tramos();
  if (view !== 'inicio') requestAnimationFrame(() => { M.resize(); if (p && wide) { M.select(p.id); card(null); } });
}
const go = h => { location.hash === '#' + h ? route() : location.hash = h; };
function rerender(foco) { const y = scrollY; render(); scrollTo({ top: y, behavior: 'instant' }); M.refresh(); if (foco) $(foco)?.focus({ preventScroll: true }); }
// En la portada, el tramo que se mira (o se señala) se dibuja en el plano.
function tramos() {
  const caja = $('.tramos'), ruta = $('.plano'); if (!caja) return;
  const ver = z => { ruta.dataset.on = z || ''; ruta.querySelectorAll('[data-tr]').forEach(e => e.classList.toggle('on', e.dataset.tr === z)); caja.querySelectorAll('.tramo').forEach(t => t.classList.toggle('on', t.dataset.z === z)); };
  caja.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') ver(e.target.closest('.tramo')?.dataset.z); }); caja.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') ver(''); });
  caja.addEventListener('focusin', e => ver(e.target.closest('.tramo')?.dataset.z));
  const centro = () => { if (caja.scrollWidth <= caja.clientWidth + 4) return; const c = caja.getBoundingClientRect(), fin = caja.scrollLeft + caja.clientWidth > caja.scrollWidth - 8, ts = [...caja.children]; ver((fin ? ts.at(-1) : ts.find(t => t.getBoundingClientRect().left > c.left - 60)).dataset.z); };
  let q = 0; caja.addEventListener('scroll', () => { cancelAnimationFrame(q); q = requestAnimationFrame(centro); }, { passive: true });
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { ruta.classList.add('dibuja'); o.disconnect(); setTimeout(centro, quieto() ? 0 : 1900); } }, { threshold: .35 }).observe(ruta);
}

/* ---------- Audio ---------- */
function paintAudio() {
  const a = audio, on = a.place && a.state !== 'stopped', bar = $('.player'), suena = a.state === 'playing';
  document.querySelectorAll('[data-play]').forEach(b => { const mine = on && a.place.id === b.dataset.play, pl = mine && a.state === 'playing'; const t = pl ? 'Pausar' : mine ? 'Continuar' : 'Escuchar'; b.innerHTML = ico(pl ? 'pause' : 'play') + ('solo' in b.dataset || b.closest('.map-card') && !t ? '' : t); b.setAttribute('aria-label', t); });
  document.querySelectorAll('[data-skip]').forEach(b => { b.disabled = !on; });
  document.querySelectorAll('[data-para]').forEach(el => el.classList.toggle('on', !!on && el.parentElement.dataset.leer === a.place.id && +el.dataset.para === a.para));
  document.querySelectorAll('[data-leer]').forEach(el => el.classList.toggle('suena', !!on && el.dataset.leer === a.place.id)); document.body.classList.toggle('playing', !!on); bar.hidden = !on;
  // El reproductor se crea una vez y luego solo se actualiza: así no pierde el foco ni parpadea
  if (!bar.firstChild) bar.innerHTML = `<div class="barra"><i></i></div><button class="redondo pp" type="button" data-toggle></button><a class="t"><b></b><small></small></a><button class="redondo" type="button" data-skip="1" aria-label="Párrafo siguiente">${ico('sig')}</button><button class="redondo" type="button" data-stop aria-label="Detener">${ico('stop')}</button>`;
  if (!on) { paintAudio.p = null; return; }
  const b = $('[data-toggle]', bar), t = suena ? 'Pausar' : 'Continuar'; if (b.getAttribute('aria-label') !== t) { b.setAttribute('aria-label', t); b.innerHTML = ico(suena ? 'pause' : 'play'); }
  $('.barra i', bar).style.transform = `scaleX(${a.progress})`; $('.t', bar).href = '#' + slug(a.place.base || a.place.id); $('.t b', bar).textContent = a.place.name;
  $('.t small', bar).innerHTML = `<span class="ondas${suena ? '' : ' quietas'}" aria-hidden="true"><i></i><i></i><i></i></span>${suena ? 'Párrafo' : 'En pausa, párrafo'} ${a.para + 1} de ${a.place.narration.length}`; $('[data-skip]', bar).disabled = false;
  // Lleva el párrafo que suena a la vista, salvo que la persona acabe de desplazarse
  const clave = a.place.id + a.para; if (suena && paintAudio.p !== clave) { paintAudio.p = clave; const el = $('[data-para].on'), r = el?.getBoundingClientRect(); if (r && Date.now() - tocado > 5000 && (r.top < 70 || r.bottom > innerHeight - 160)) el.scrollIntoView({ block: 'center', behavior: quieto() ? 'auto' : 'smooth' }); }
;
}
let tocado = 0; for (const e of ['wheel', 'touchmove']) addEventListener(e, () => { tocado = Date.now(); }, { passive: true });
audio.onchange = paintAudio;
audio.onerror = () => toast('Este dispositivo no ha podido leer el texto en voz alta. Puedes seguir la guía leyendo: el texto es el mismo.');
audio.onfinish = p => !p.base && p.on_the_way.length ? toast(`De camino: ${p.on_the_way[0].title}`, { play: 'camino:' + p.id, texto: 'Escuchar' }) : toast('Fin de la narración');

/* ---------- Mapa ---------- */
function card(p, x) {
  const el = $('.map-card'); el.hidden = !p && !x; if (el.hidden) return; const n = nav(p || x);
  el.dataset.z = p ? p.zone : 'eixample'; el.style.gridTemplateColumns = p ? '' : '1fr';
  el.innerHTML = (p ? img(p) : '') + `<div><h3>${p ? p.order + '. ' : ''}${esc((p || x).name || x.title)}</h3><p>${esc(p ? p.tagline : x.text)}${p ? `. ${p.visit_minutes} min.` : ''}</p><div class="row">${p ? `<button class="btn" type="button" data-play="${p.id}"></button><a class="btn alt" href="#${slug(p.id)}">Ver ficha</a>` : ''}<a class="btn alt" href="${n.google}" target="_blank" rel="noopener">${p ? 'Ir' : 'Cómo llegar'}</a></div></div><button class="icon-btn x" type="button" data-close aria-label="Cerrar">${ico('x')}</button>`; paintAudio();
}
async function locate() {
  toast('Buscando tu ubicación…');
  try { const g = await M.locate(); me = g.pos; const c = [...data.places].sort((a, b) => metres(me, [a.lat, a.lon]) - metres(me, [b.lat, b.lon]))[0]; toast(g.near ? `La parada más cercana es ${c.name}, a unos ${km(metres(me, [c.lat, c.lon]))} en línea recta` : 'Estás lejos de la ruta. Cuando llegues a Barcelona, vuelve a tocar «Mi ubicación».'); }
  catch (e) { toast(e.code === 1 ? 'No hay permiso de ubicación. Puedes activarlo en los ajustes del navegador para esta página.' : 'No se ha podido obtener la ubicación. Prueba al aire libre o con la ubicación del móvil activada.'); }
}

/* ---------- Ajustes ---------- */
function ajustes() {
  const d = $('#dlg-ajustes'), vs = audio.voices(), seg = (id, cur, xs) => `<div class="row" role="group">${xs.map(([v, t]) => `<button class="chip" type="button" data-set="${id}" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${t}</button>`).join('')}</div>`;
  d.innerHTML = `<h2 id="aj-t">Ajustes</h2><div class="campo"><b>Aspecto</b>${seg('tema', store.get('tema'), [['light', 'Claro'], ['dark', 'Oscuro'], ['sistema', 'Del sistema']])}</div><div class="campo"><b>Tamaño del texto</b>${seg('size', store.get('size'), [[1, 'Normal'], [1.15, 'Grande'], [1.3, 'Muy grande']])}</div>
  <div class="campo"><b>Velocidad de la voz</b>${seg('rate', store.get('rate'), [[.8, 'Lenta'], [1, 'Normal'], [1.2, 'Rápida'], [1.4, 'Muy rápida']])}</div>
  <div class="campo"><label for="voz">Voz</label>${vs.length ? `<select id="voz">${vs.map(v => `<option value="${esc(v.voiceURI)}" ${v.voiceURI === store.get('voice') ? 'selected' : ''}>${esc(v.name)} (${esc(v.lang)})${v.localService ? '' : ', necesita conexión'}</option>`).join('')}</select>` : '<p style="margin:0">No se ha encontrado ninguna voz en español en este dispositivo. Puedes instalar una en los ajustes del móvil, en «Texto a voz» o «Contenido leído».</p>'}<small>Las voces las pone tu dispositivo. Algunas solo funcionan con internet.</small></div>
  <div class="row"><button class="btn" type="button" data-cerrar>Listo</button>${vs.length ? '<button class="btn alt" type="button" id="probar">Probar la voz</button>' : ''}</div>`;
  if (!d.open) d.showModal();
}
async function compartir(p) {
  const url = location.href.split('#')[0] + '#' + slug(p.id);
  try { if (navigator.share) await navigator.share({ title: p.name, text: `${p.name}: ${p.tagline}`, url }); else { await navigator.clipboard.writeText(url); toast('Enlace copiado'); } }
  catch (e) { if (e.name !== 'AbortError') toast('No se ha podido compartir desde aquí'); }
}
// Claro, oscuro o el del sistema: cambia los colores, el mapa y la barra del navegador
const oscuro = matchMedia('(prefers-color-scheme: dark)'), metas = [...document.querySelectorAll('meta[name=theme-color]')];
function applyTema() {
  const t = store.get('tema'), r = document.documentElement; t === 'sistema' ? delete r.dataset.theme : r.dataset.theme = t;
  const d = t === 'dark' || t === 'sistema' && oscuro.matches; metas.forEach(m => { m.content = d ? '#2B2547' : '#DAD3F6'; }); M?.tema();
}
oscuro.addEventListener('change', applyTema);
const applySize = () => document.documentElement.style.setProperty('--escala', store.get('size'));

/* ---------- Eventos ---------- */
document.addEventListener('click', ev => {
  const t = ev.target.closest('button,a,[data-para]'); if (!t) return; const s = t.dataset;
  if (s.play) { audio.toggle(P(s.play)); }
  else if ('recargar' in s) location.reload();
  else if ('toggle' in s) audio.toggle(audio.place);
  else if ('stop' in s) audio.stop();
  else if (s.skip) audio.skip(+s.skip);
  else if (s.para) { if (t.parentElement.classList.contains('suena') && !getSelection()?.toString()) audio.play(audio.place, +s.para); }
  else if (s.visit) { const on = store.toggle('visited', s.visit); rerender('[data-visit]'); toast(on ? 'Parada marcada como vista' : 'Parada pendiente de nuevo'); if (on && P(s.visit).kind !== 'memoria') trencadis($('[data-visit]')); }
  else if (s.fav) { const on = store.toggle('fav', s.fav); rerender('[data-fav]'); toast(on ? 'Guardada en favoritas' : 'Quitada de favoritas'); }
  else if (s.compartir) compartir(P(s.compartir));
  else if (s.done) { if (P(s.done).kind !== 'memoria') trencadis(t); store.toggle('visited', s.done, true); audio.stop(); const n = data.places[P(s.done).order]; M.refresh(); if (n) go(slug(n.id)); else { go('progreso'); setTimeout(() => trencadis($('.manzanas'), 60), 700); } }
  else if (s.foto) { const p = data.places.find(x => '#' + slug(x.id) === location.hash), f = +s.foto < 0 ? p.photo : p.detail_photos[+s.foto], d = $('#dlg-foto'); d.innerHTML = `<img src="${f.file}" alt="${esc(f.caption || 'Foto de ' + p.name)}"><p>${credito(f)}</p><button class="btn sol" type="button" data-cerrar>Cerrar</button>`; d.showModal(); }
  else if (s.onmap) { const p = P(s.onmap); if (!matchMedia('(min-width:960px)').matches) go('mapa'); setTimeout(() => { M.resize(); M.select(p.id); card(p); }, 60); }
  else if (s.kind) { filtro.kind = s.kind; document.querySelectorAll('[data-kind]').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === s.kind)); $('#lista').innerHTML = listado(); M.filter(filtered().map(p => p.id)); }
  else if (s.cell) { t.setAttribute('aria-pressed', t.getAttribute('aria-pressed') !== 'true'); const sel = [...document.querySelectorAll('.celda[aria-pressed=true]')], n = sel.reduce((a, c) => a + MAGIC[+c.dataset.cell], 0); if (n === 33) trencadis($('.cuadro')); $('.suma').textContent = n === 33 ? `¡33! Con ${sel.length} números. Prueba otra combinación.` : `Suma: ${n}${n > 33 ? '. Te has pasado.' : ''}`; }
  else if (s.set) { store.set(s.set, s.set === 'tema' ? s.v : +s.v); applySize(); if (s.set === 'tema') applyTema(); if (s.set === 'rate') audio.refresh(); ajustes(); $(`[data-set="${s.set}"][data-v="${s.v}"]`)?.focus(); }
  else if ('close' in s) { card(null); M.select(null); }
  else if ('cerrar' in s) t.closest('dialog').close();
  else if (t.id === 'btn-ajustes') ajustes();
  else if (t.id === 'probar') { const u = new SpeechSynthesisUtterance('Hola. Esta es la voz que os acompañará por Barcelona.'), v = audio.voices().find(x => x.voiceURI === store.get('voice')) || audio.voices()[0]; u.voice = v; u.lang = v.lang; u.rate = store.get('rate'); audio.pause(); speechSynthesis.cancel(); speechSynthesis.speak(u); }
  else if (t.id === 'btn-ubicacion') locate();
  else if (t.id === 'btn-ruta') { card(null); M.select(null); M.fitRoute(); }
  else if (t.id === 'btn-estilo') { illustrated = !illustrated; M.illustrated(illustrated); t.setAttribute('aria-pressed', illustrated); t.innerHTML = ico('capas') + (illustrated ? 'Ver callejero' : 'Ver plano ilustrado'); }
  else if (t.id === 'btn-instalar') { installEvent?.prompt(); installEvent = null; t.hidden = true; }
  else if (t.id === 'btn-borrar') { const d = $('#dlg-aviso'); d.innerHTML = '<h2>¿Borrar el progreso?</h2><p>Se perderán las paradas visitadas, las favoritas y los detalles encontrados de este dispositivo.</p><div class="row"><button class="btn" type="button" id="borrar-si">Borrar</button><button class="btn alt" type="button" data-cerrar>Cancelar</button></div>'; d.showModal(); }
  else if (t.id === 'borrar-si') { store.reset(); $('#dlg-aviso').close(); rerender(); toast('Progreso borrado'); }
});
document.addEventListener('change', ev => { const s = ev.target.dataset; if (s.found) { store.toggle('found', s.found, ev.target.checked); if (ev.target.checked && P(s.found.split(':')[0]).look_for.every((_, k) => store.has('found', s.found.split(':')[0] + ':' + k))) { toast('¡Habéis encontrado todos los detalles de esta parada!'); if (P(s.found.split(':')[0]).kind !== 'memoria') trencadis(ev.target, 24); } } if (ev.target.id === 'voz') { store.set('voice', ev.target.value); audio.refresh(); } });
document.addEventListener('input', ev => { if (ev.target.id === 'q') { filtro.q = ev.target.value.trim(); $('#lista').innerHTML = listado(); M.filter(filtered().map(p => p.id)); } });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; const b = $('#btn-instalar'); if (b) b.hidden = false; });
matchMedia('(min-width:960px)').addEventListener('change', () => data && route());

/* ---------- Arranque ---------- */
(async () => {
  applySize(); if (store.get('tema') !== 'sistema') applyTema(); $('#btn-ajustes').innerHTML = ico('ajustes'); $('.tabs').innerHTML = TABS.map(([h, t]) => `<a href="#${h}">${ico(h)}${t}</a>`).join('');
  $('#btn-ubicacion').innerHTML = ico('yo') + 'Mi ubicación'; $('#btn-ruta').innerHTML = ico('ruta') + 'Toda la ruta'; $('#btn-estilo').innerHTML = ico('capas') + 'Ver plano ilustrado';
  try {
    const [d, b] = await Promise.all([json('data/route-data.json'), json('data/base-map.json')]); data = d; base = b; mapaRuta = plano(d, b);
    M = createMap(d, b, (p, x) => { if (p) { M.select(p.id, false); card(p); M.reveal(p.id); } else { M.select(null); card(null, x); } });
  } catch (e) { console.error(e); main.innerHTML = '<div class="page"><h1>No se ha podido cargar la ruta</h1><p>Comprueba la conexión y vuelve a abrir la página. Si la has abierto haciendo doble clic en el archivo, sigue los pasos del README: necesita un pequeño servidor local.</p></div>'; return; }
  addEventListener('hashchange', route); route();
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    // Si ya había una versión y llega otra, lo avisa
    const habia = navigator.serviceWorker.controller; if (habia) navigator.serviceWorker.addEventListener('controllerchange', () => toast('Hay una versión nueva', { texto: 'Actualizar' }), { once: true });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(() => { /* vista previa sin modo offline */ });
  }
})();
