// Lectura en voz alta con la voz del propio dispositivo (Web Speech API).
// El texto se lee frase a frase: así «pausa» funciona igual en Android, iPhone y ordenador,
// y se evita que Chrome corte las locuciones largas.
import { store } from './store.js';
const synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
const split = t => t.match(/[^.!?…]+[.!?…]+["»”)]*\s*|[^.!?…]+$/g) || [t];
let queue = [], i = 0, token = 0, lock = null, timer = 0;
export const audio = {
  supported: !!synth && 'SpeechSynthesisUtterance' in window,
  state: 'stopped', place: null, onchange: () => {}, onerror: () => {}, onfinish: () => {},
  get para() { return queue[i]?.para ?? 0; },
  get progress() { return queue.length ? i / queue.length : 0; },
  voices() { return synth ? synth.getVoices().filter(v => /^es/i.test(v.lang)).sort((a, b) => /ES/.test(b.lang) - /ES/.test(a.lang)) : []; },
  play(place, para = 0) {
    if (!this.supported) return this.onerror('sin-voz');
    this.place = place;
    queue = place.narration.flatMap((t, k) => split(t).map(s => ({ para: k, text: s.trim() }))).filter(q => q.text);
    i = Math.max(0, queue.findIndex(q => q.para === para));
    this.run();
  },
  run() {
    const mine = ++token; synth.cancel(); this.state = 'playing'; keepAwake(true);
    const next = () => {
      if (mine !== token) return;
      if (i >= queue.length) { i = 0; this.state = 'stopped'; keepAwake(false); this.onchange(); this.onfinish(this.place); return; }
      const u = new SpeechSynthesisUtterance(queue[i].text), v = this.voices().find(x => x.voiceURI === store.get('voice')) || this.voices()[0];
      if (v) u.voice = v; u.lang = v?.lang || 'es-ES'; u.rate = store.get('rate');
      let started = false; u.onstart = () => { started = true; clearTimeout(timer); };
      u.onend = () => { if (mine === token) { i++; next(); } };
      u.onerror = ev => { if (mine !== token || ev.error === 'canceled' || ev.error === 'interrupted') return; this.pause(); this.onerror(ev.error); };
      clearTimeout(timer); timer = setTimeout(() => { if (mine === token && !started && !synth.speaking) { this.pause(); this.onerror('sin-voz'); } }, 5000);
      this.utter = u; synth.speak(u); this.onchange();
    };
    setTimeout(next, 60); this.onchange();
  },
  pause() { if (this.state !== 'playing') return; token++; clearTimeout(timer); synth.cancel(); this.state = 'paused'; keepAwake(false); this.onchange(); },
  resume() { if (this.state === 'paused') this.run(); },
  toggle(place) { if (this.place?.id === place.id && this.state !== 'stopped') this.state === 'playing' ? this.pause() : this.resume(); else this.play(place); },
  skip(n) { if (this.state === 'stopped') return; const t = Math.max(0, Math.min(this.place.narration.length - 1, this.para + n)); i = queue.findIndex(q => q.para === t); this.state === 'playing' ? this.run() : this.onchange(); },
  stop() { token++; clearTimeout(timer); synth?.cancel(); i = 0; this.state = 'stopped'; this.place = null; keepAwake(false); this.onchange(); },
  refresh() { if (this.state === 'playing') this.run(); }
};
async function keepAwake(on) { try { if (on && !lock) { lock = await navigator.wakeLock?.request('screen'); lock?.addEventListener('release', () => { lock = null; }); } else if (!on) { await lock?.release(); lock = null; } } catch { lock = null; } }
addEventListener('pagehide', () => synth?.cancel());
