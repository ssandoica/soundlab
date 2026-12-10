/* SoundLab · UD2 · Propagación y distancia crítica · audio (Claude)
   Una fuente seca común y ganancias que salen de los niveles del modelo (fisica.js), sin compresor
   y sin normalizar según la posición: si el modelo dice −6 dB, se oyen −6 dB.
   - Cada grabación se ajusta UNA vez al cargarla a un valor eficaz fijo (REF_RMS). No depende de la escena.
   - Nivel digital = nivel del modelo − desplazamiento del laboratorio (offsetDb). Son dB digitales
     relativos, no dB SPL calibrados.
   - Reverberante: convolución con una respuesta al impulso sintética (ruido que cae 60 dB en el TR),
     de energía 1 (Σh² = 1) y con ConvolverNode.normalize = false. Así su salida tiene el mismo valor
     eficaz que la entrada y el nivel reverberante lo fija solo su ganancia.
   - Volumen de escucha: una ganancia global, igual para todo, que nunca cambia con la posición.
     Con 0 dB, el desplazamiento de cada laboratorio deja al menos 3 dB de margen hasta 0 dBFS en el
     peor caso (posición más cercana, máxima ganancia y la señal con más picos). Para que al fondo se
     oiga bien, la escucha puede subir hasta +36 dB. Entonces cerca de la
     fuente los picos pasarían de 0 dBFS: un limitador al final (umbral −3 dBFS) evita la saturación y
     la página avisa de que ahí los dB ya no son exactos. Por debajo del umbral no toca nada. */

const REF_RMS = 0.1;                     // −20 dBFS eficaces: deja ~17 dB de margen a la voz
const dB = x => 10 ** (x / 20);
const SR_DESTINO = 48000;
import {ESTANTES, estantesA} from './aire.js';
// Nivel del modelo que suena a −20 dBFS eficaces con el volumen de escucha al máximo (0 dB).
// Elegidos para que el peor caso de cada laboratorio quede al menos 3 dB por debajo de 0 dBFS de pico
// (lo comprueba pruebas/audio.html): festival 120 dB a 1 m; sala 104 dB de directo a 0,5 m con +12 dB de ganancia.
export const DESPLAZAMIENTO = {festival: 121, sala: 110};   // sala: 110 desde que el directivo da +12 dB
// Volumen de escucha con el que arrancan las páginas: en la posición inicial del sonómetro la señal queda
// hacia −30 dBFS eficaces, que se oye bien. Muy cerca de la fuente actuará el limitador (y la página lo avisa).
export const ESCUCHA_INICIAL = {festival: 18, sala: 24};
export const UMBRAL_LIMITADOR = dB(-3);
// Curva del limitador (WaveShaper): y = x por debajo del umbral; por encima, se acerca a ±1 con una tangente
// hiperbólica que empalma con pendiente 1. Todo lo que no pasa de −3 dBFS sale idéntico.
const ENTRADA_MAX = 64;                  // +36 dB: lo máximo que puede entrar al limitador
function curvaLimitador(n = 65537, maxEntrada = ENTRADA_MAX) {
  const c = new Float32Array(n), u = UMBRAL_LIMITADOR, r = 1 - u;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1) * 2 - 1) * maxEntrada, a = Math.abs(x);
    c[i] = Math.sign(x) * (a <= u ? a : u + r * Math.tanh((a - u) / r));
  }
  return c;
}
const FUENTES = {
  voz: {nombre: 'Voz hablada', archivos: ['./audio/voz_hablada.mp3']},
  musica: {nombre: 'Música', archivos: ['./audio/musica_rock.mp3']},
  rosa: {nombre: 'Ruido rosa', archivos: []},
};
export const CREDITO_MUSICA = 'Música: «Ciptuned Rock tune», de bertsz (OpenGameArt, CC0). Adaptación: fragmento de 32 compases en mono y en bucle.';
export const CREDITO_VOZ = 'Voz hablada: LibriSpeech 3436-172162-0000, «The Age of Chivalry» leído por Anders Lankford (openslr.org/12, vía github.com/librosa/data), CC BY 4.0. Adaptación: silencios recortados, mono, en bucle.';
const BASE = new URL('./', import.meta.url);

function rms(a) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * a[i]; return Math.sqrt(s / a.length); }
function pico(a) { let p = 0; for (let i = 0; i < a.length; i++) { const x = Math.abs(a[i]); if (x > p) p = x; } return p; }

// Ruido rosa (filtro de Paul Kellet), mono, ajustado a REF_RMS
export function ruidoRosa(ctx, segundos = 8, semilla = 1) {
  const n = Math.round(ctx.sampleRate * segundos), b = ctx.createBuffer(1, n, ctx.sampleRate), x = b.getChannelData(0);
  let s = semilla, b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  const r = () => { s = (s * 16807) % 2147483647; return s / 1073741823.5 - 1; };
  for (let i = 0; i < n; i++) {
    const w = r();
    b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
    x[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926;
  }
  const k = REF_RMS / rms(x); for (let i = 0; i < n; i++) x[i] *= k;
  const f = Math.round(ctx.sampleRate * 0.02); for (let i = 0; i < f; i++) { x[i] *= i / f; x[n - 1 - i] *= i / f; }   // bucle sin clic
  return b;
}

// Respuesta al impulso: ruido estéreo incorrelado que cae 60 dB en tr segundos, energía 1 por canal
export function respuestaImpulso(ctx, tr, semilla = 7) {
  const sr = ctx.sampleRate, pre = Math.round(0.02 * sr), sube = Math.round(0.015 * sr);   // 20 ms antes de las reflexiones
  const n = pre + Math.round(Math.min(4, tr * 1.4) * sr), b = ctx.createBuffer(2, n, sr);
  let s = semilla; const r = () => { s = (s * 16807) % 2147483647; return s / 1073741823.5 - 1; };
  for (let c = 0; c < 2; c++) {
    const h = b.getChannelData(c); let e = 0;
    for (let i = pre; i < n; i++) { const t = (i - pre) / sr, env = Math.exp(-6.907755 * t / tr) * Math.min(1, (i - pre) / sube); h[i] = r() * env; e += h[i] * h[i]; }
    const k = 1 / Math.sqrt(e); for (let i = pre; i < n; i++) h[i] *= k;
  }
  return b;
}

const semillaTR = tr => 7 + Math.round(tr * 10);

export class MotorAudio {
  // offsetDb: nivel del modelo que corresponde a REF_RMS con el volumen de escucha en 0 dB
  // contexto: solo para las pruebas (OfflineAudioContext); en la página se crea al pulsar Escuchar.
  // aire: true añade la absorción del aire (solo festival). Con aire false no se crea ningún nodo nuevo.
  constructor({offsetDb, fuente = 'voz', conSala = false, contexto = null, escuchaDb = 0, aire = false}) {
    Object.assign(this, {offsetDb, conAire: aire, aireActivo: aire, rAire: 1, fuenteSel: fuente, conSala, ctx: null, contextoFijo: contexto, _ficha: 0, cerrado: false, sonando: false, buffers: {}, modo: 'ambos',
      niv: {directo: -Infinity, reverberante: -Infinity}, escuchaDb, tr: 1, avisoPico: null});
  }
  async _ctx() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !this.contextoFijo) await this.ctx.resume(); return this.ctx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = this.ctx = this.contextoFijo || new AC({sampleRate: SR_DESTINO, latencyHint: 'interactive'});
    this.escucha = ctx.createGain(); this.escucha.gain.value = dB(this.escuchaDb);
    this.analizador = ctx.createAnalyser(); this.analizador.fftSize = 2048;
    // Limitador de seguridad sin ganancia de compensación ni retardo: curva lineal hasta −3 dBFS y
    // recorte suave por encima (el analizador mide antes, para avisar en cuanto actúa)
    // (el WaveShaper solo admite entradas entre −1 y 1: se divide antes por ENTRADA_MAX y la curva lo deshace)
    const pre = ctx.createGain(); pre.gain.value = 1 / ENTRADA_MAX;
    const L = this.limitador = ctx.createWaveShaper(); L.curve = curvaLimitador(); L.oversample = '4x';
    this.escucha.connect(this.analizador); this.escucha.connect(pre); pre.connect(L); L.connect(ctx.destination);
    this.gDir = ctx.createGain(); this.gDir.gain.value = 0;
    if (this.conAire) {
      // Dos caminos en paralelo desde el directo: ideal (sin filtros) y con absorción del aire (cascada de
      // highshelf). Se pasa de uno a otro con un fundido; en reposo uno vale exactamente 1 y el otro 0.
      this.gIdeal = ctx.createGain(); this.gAire = ctx.createGain();
      this.gIdeal.gain.value = this.aireActivo ? 0 : 1; this.gAire.gain.value = this.aireActivo ? 1 : 0;
      const g = estantesA(this.rAire, ctx.sampleRate);
      this.estantes = ESTANTES.map((f, k) => { const b = ctx.createBiquadFilter(); b.type = 'highshelf'; b.frequency.value = f; b.gain.value = g[k]; return b; });
      this.gDir.connect(this.gIdeal); this.gIdeal.connect(this.escucha);
      this.estantes.reduce((a, b) => (a.connect(b), b), this.gDir); this.estantes.at(-1).connect(this.gAire); this.gAire.connect(this.escucha);
    } else this.gDir.connect(this.escucha);
    if (this.conSala) {
      this.conv = [0, 1].map(() => { const c = ctx.createConvolver(); c.normalize = false; const g = ctx.createGain(); g.gain.value = 0; c.connect(g); return {c, g}; });
      this.gRev = ctx.createGain(); this.gRev.gain.value = 0; this.gRev.connect(this.escucha);
      for (const k of this.conv) k.g.connect(this.gRev);
      this.activo = 0; this.conv[0].c.buffer = respuestaImpulso(ctx, this.tr, semillaTR(this.tr)); this.conv[0].g.gain.value = 1;
    }
    return ctx;
  }
  async _buffer(nombre) {
    const ctx = this.ctx;
    if (this.buffers[nombre]) return this.buffers[nombre];
    if (nombre === 'rosa') return (this.buffers.rosa = ruidoRosa(ctx));
    const datos = await Promise.all(FUENTES[nombre].archivos.map(f => fetch(new URL(f, BASE)).then(r => { if (!r.ok) throw new Error(f); return r.arrayBuffer(); }).then(a => ctx.decodeAudioData(a))));
    const n = Math.min(...datos.map(d => d.length)), out = ctx.createBuffer(1, n, ctx.sampleRate), x = out.getChannelData(0);
    for (const d of datos) { const y = d.getChannelData(0); for (let i = 0; i < n; i++) x[i] += y[i]; }
    const k = REF_RMS / rms(x); for (let i = 0; i < n; i++) x[i] *= k;
    const f = Math.round(ctx.sampleRate * 0.03); for (let i = 0; i < f; i++) { x[i] *= i / f; x[n - 1 - i] *= i / f; }
    return (this.buffers[nombre] = out);
  }
  async play() {
    // Cada llamada lleva una ficha: si mientras se carga se pide otra fuente o se sale del laboratorio,
    // esta llamada se abandona sin tocar nada (no quedan fuentes sonando ni nodos colgados).
    const ficha = ++this._ficha;
    const ctx = await this._ctx(); if (ficha !== this._ficha || this.cerrado) return false;
    const buf = await this._buffer(this.fuenteSel); if (ficha !== this._ficha || this.cerrado) return false;
    this._pararFuente();
    const src = this.src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    src.connect(this.gDir); if (this.conSala) for (const k of this.conv) src.connect(k.c);
    if (this.conSala) await this._calibrar();
    if (ficha !== this._ficha || this.cerrado) { src.disconnect(); return false; }
    src.start(); this.sonando = true; this._aplicar(true); this._vigilar(); return true;
  }
  stop() { this._ficha++; this._pararFuente(); this.sonando = false; }
  _pararFuente() { if (this.src) { try { this.src.stop(); } catch (e) {} this.src.disconnect(); this.src = null; } }
  async fuente(nombre) { this.fuenteSel = nombre; if (this.sonando) await this.play(); else if (this.ctx && this.conSala) { await this._calibrar(); this._aplicar(); } }
  // Distancia para la absorción del aire (la del centro acústico). Cambios suaves para que no haya clics.
  distanciaAire(r) {
    this.rAire = r; if (!this.ctx || !this.conAire) return;
    const g = estantesA(r, this.ctx.sampleRate), t = this.ctx.currentTime;
    this.estantes.forEach((b, k) => b.gain.setTargetAtTime(g[k], t, 0.06));
  }
  absorcionAire(activa) {
    this.aireActivo = activa; if (!this.ctx || !this.conAire) return;
    const t = this.ctx.currentTime;
    for (const [p, v] of [[this.gAire.gain, activa ? 1 : 0], [this.gIdeal.gain, activa ? 0 : 1]]) { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(v, t + 0.08); }
  }
  niveles(directo, reverberante = -Infinity) { this.niv = {directo, reverberante}; this._aplicar(); }
  modoEscucha(m) { this.modo = m; this._aplicar(); }
  volumenEscucha(db) { this.escuchaDb = db; if (this.ctx) this.escucha.gain.setTargetAtTime(dB(db), this.ctx.currentTime, 0.03); }
  tiempoReverberacion(tr) {
    this.tr = tr; if (!this.ctx || !this.conSala) return;
    // Cambio sin clics: la respuesta nueva entra en el convolver libre y se funde en 0,25 s
    const libre = 1 - this.activo, t = this.ctx.currentTime;
    this.conv[libre].c.buffer = respuestaImpulso(this.ctx, tr, semillaTR(tr));
    this.conv[libre].g.gain.setTargetAtTime(1, t, 0.08); this.conv[this.activo].g.gain.setTargetAtTime(0, t, 0.08);
    this.activo = libre;
    this._calibrar().then(() => { if (!this.cerrado) this._aplicar(); });
  }
  // Calibración de la reverberación con la señal que suena: una respuesta al impulso aleatoria no tiene
  // exactamente ganancia 1 para cada espectro (con ruido rosa se desvía hasta ~0,5 dB). Se mide una vez,
  // sin tarjeta de sonido, cuánto cambia el valor eficaz al convolucionar ESTA señal con ESTA respuesta,
  // y se compensa en la ganancia del reverberante. No depende de la posición del oyente.
  async _calibrar() {
    if (!this.conSala) return; this._cal = this._cal || {};
    const clave = this.fuenteSel + '|' + this.tr; if (clave in this._cal) return;
    // Se mide un periodo completo del bucle ya en régimen (después de la cola), para que una señal
    // que cambia en el tiempo, como la voz, se compare consigo misma entera.
    const sr = this.ctx.sampleRate, buf = await this._buffer(this.fuenteSel), cola = Math.ceil(this.tr * 1.4 + 0.1), n = Math.round((cola + buf.duration) * sr);
    const off = new OfflineAudioContext(2, n, sr), s = off.createBufferSource(), c = off.createConvolver();
    c.normalize = false; c.buffer = respuestaImpulso(off, this.tr, semillaTR(this.tr)); s.buffer = buf; s.loop = true; s.connect(c); c.connect(off.destination); s.start();
    const r = await off.startRendering(), desde = Math.round(cola * sr);
    let e = 0, k = 0; for (let ch = 0; ch < 2; ch++) { const x = r.getChannelData(ch); for (let i = desde; i < n; i++) { e += x[i] * x[i]; k++; } }
    const salida = Math.sqrt(e / k), entrada = rms(buf.getChannelData(0));
    this._cal[clave] = entrada / salida;
  }
  _corr() { return (this._cal && this._cal[this.fuenteSel + '|' + this.tr]) || 1; }
  // Ganancia lineal que corresponde a un nivel del modelo (la misma regla para directo y reverberante)
  ganancia(nivelDb) { return Number.isFinite(nivelDb) ? dB(nivelDb - this.offsetDb) : 0; }
  _aplicar(inmediato) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, gd = this.modo === 'reverberante' ? 0 : this.ganancia(this.niv.directo), gr = this.modo === 'directo' ? 0 : this.ganancia(this.niv.reverberante);
    const set = (p, v) => inmediato ? p.setValueAtTime(v, t) : p.setTargetAtTime(v, t, 0.03);
    set(this.gDir.gain, gd); if (this.conSala) set(this.gRev.gain, gr * this._corr());
  }
  // Aviso de limitador: avisa cuando los picos antes del limitador pasan de −3 dBFS (ahí los dB dejan de ser exactos)
  _vigilar() {
    if (this._vig || this.contextoFijo) return; const a = new Float32Array(this.analizador.fftSize);
    this._vig = setInterval(() => { if (!this.sonando) return; this.analizador.getFloatTimeDomainData(a); const p = pico(a); if (this.avisoPico) this.avisoPico(p); }, 120);
  }
  async cerrar() { this.cerrado = true; this.stop(); clearInterval(this._vig); this._vig = null; if (this.ctx && !this.contextoFijo) { try { await this.ctx.close(); } catch (e) {} this.ctx = null; } }
}
export {FUENTES, REF_RMS};
