// Progreso y ajustes. Se guardan solo en este dispositivo.
const KEY = 'bcn-paso-a-paso-v1';
const base = { visited: [], fav: [], found: [], current: 'passeig_gracia', size: 1, rate: 1, voice: '', modo: 'escuchar' };
let data = { ...base };
try { data = { ...base, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* sin almacenamiento: se usa la memoria */ }
for (const k of ['visited', 'fav', 'found']) if (!Array.isArray(data[k])) data[k] = [];
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* modo privado */ } };
export const store = {
  get: k => data[k],
  set(k, v) { data[k] = v; save(); },
  has: (k, id) => data[k].includes(id),
  toggle(k, id, on = !data[k].includes(id)) { data[k] = on ? [...new Set([...data[k], id])] : data[k].filter(x => x !== id); save(); return on; },
  reset() { data = { ...base, size: data.size, rate: data.rate, voice: data.voice, modo: data.modo }; save(); }
};
