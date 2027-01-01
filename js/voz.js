// Prepara el texto escrito para leerlo en voz alta: los textos llevan cifras y números romanos,
// que se leen bien en pantalla pero no siempre en voz.
const V = { I: 1, V: 5, X: 10 }, roman = s => [...s].reduce((a, c, i) => a + (V[c] < (V[s[i + 1]] || 0) ? -V[c] : V[c]), 0);
const ORD = ['', 'primero', 'segundo', 'tercero', 'cuarto', 'quinto', 'sexto', 'séptimo', 'octavo', 'noveno', 'décimo'];
export const hablar = t => t
  .replace(/\b([Ss]iglos?) ([IVX]+)\b/g, (_, s, r) => `${s} ${roman(r) === 1 ? 'primero' : roman(r)}`)
  .replace(/\b(Carlos|Felipe|Alfonso|Jaume) ([IVX]+)\b/g, (_, n, r) => `${n} ${ORD[roman(r)] || roman(r)}`)
  .replace(/(\d)\.(\d{3})\b/g, '$1$2').replace(/a\. C\./g, 'antes de Cristo').replace(/23-F/g, '23 efe').replace(/[«»]/g, '');
export const frases = t => hablar(t).match(/[^.!?…]+[.!?…]+[")]*\s*|[^.!?…]+$/g) || [t];
