/*
 * Écrit la voix de l'élève sur son appareil, dans un fil séparé (Web Worker) : la page reste fluide.
 * Le son n'est envoyé nulle part. Le réseau sert seulement à télécharger une fois le modèle de la langue,
 * et l'en-tête envoyé avec ce fichier (next.config.ts) limite les adresses possibles.
 *
 * Étapes : son du micro → 16 000 valeurs par seconde → énergie dans 80 bandes de fréquence, 100 fois par
 * seconde → réseau de neurones (encodeur, décodeur, jointure) → morceaux de mots → phrases.
 */

/** Moteur de calcul. Chargé par « load » : un import en tête de fichier suivrait les règles de la page, qui le bloquent. */
const ORT = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/";
let ort;
/** Modèles Kroko ASR, de Banafo (licence CC BY-SA). Un fichier dont la taille ou l'empreinte SHA-256 a changé est refusé. */
const HOST = "https://huggingface.co/csukuangfj/sherpa-onnx-streaming-zipformer-";
const MODELS = {
  fr: {
    folder: "fr-kroko-2025-08-06/resolve/08b84b7b7cf519be9817e9c16919d96a7a8bad91/",
    files: {
      "tokens.txt": [5415, "fedfb9c844bfb2bf14171f8184863e3d617b815a8667bdd9fc9a3149fde73298"],
      "joiner.onnx": [336817, "a51eec759bcdcaae2614686fa2a8b57417b2d420dd55a5a5558b388d35a9b2b6"],
      "decoder.onnx": [617488, "6aed547570e3ab5afc05429a017cedd3a056c16df3baa5703f02461cefa25bac"],
      "encoder.onnx": [70092599, "e02facae1daf6f1f13da67ea3ace7c722516d0868d1768d78c0580bc22cc0c5b"],
    },
  },
  en: {
    folder: "en-kroko-2025-08-06/resolve/572aaf4e2e0c603c3fc2a574d096e755a178faa1/",
    files: {
      "tokens.txt": [6310, "396dbeb5f4858875690716084f54e90d339679d0ba3e6b5b584f3d7589254d2d"],
      "joiner.onnx": [336817, "d406f616736350e2a7df3e39398b78eb2fc1a2ca6973a19d3853fa3227e25b52"],
      "decoder.onnx": [617488, "455ba38466fce8d5a57e7db68a323b684079ca4d9e1dd93a740d9b2429aae3b1"],
      "encoder.onnx": [70092599, "d4881c57449d581e0770fd53fa66c2fdc6cd167d92ece7c715e603defc96d9d4"],
    },
  },
};
/** Copie gardée sur l'appareil, une par langue (même nom dans voice-local.ts). */
const CACHE = "voix-kroko-2025-08-";

const RATE = 16000;
const SHIFT = 160;
const WINDOW = 400;
const FFT = 512;
const BANDS = 80;
/** L'encodeur lit 141 colonnes à la fois et avance de 128 (1,28 s). Il rend une valeur toutes les 40 ms. */
const READ = 141;
const STEP = 128;
/** Une pause de 0,8 s termine la phrase. */
const PAUSE = 20;

// ---------------------------------------------------------------- Son

/** Ramène le son du micro (souvent 48 000 valeurs par seconde) à 16 000, sans repliement. */
class Resampler {
  constructor(from) {
    this.from = from;
    this.cut = Math.min(1, RATE / from) * 0.95;
    this.reach = Math.ceil(10 / this.cut);
    this.filters = new Map();
    this.input = new Float32Array(this.reach);
    this.first = -this.reach;
    this.next = 0;
  }
  filter(phase) {
    let filter = this.filters.get(phase);
    if (!filter) {
      filter = new Float32Array(2 * this.reach);
      for (let index = 0; index < filter.length; index++) {
        const x = index - this.reach + 1 - phase / RATE;
        const y = Math.PI * this.cut * x;
        const taper = Math.abs(x) < this.reach ? 0.5 + 0.5 * Math.cos((Math.PI * x) / this.reach) : 0;
        filter[index] = this.cut * (y === 0 ? 1 : Math.sin(y) / y) * taper;
      }
      this.filters.set(phase, filter);
    }
    return filter;
  }
  push(samples) {
    if (this.from === RATE) return samples;
    const input = new Float32Array(this.input.length + samples.length);
    input.set(this.input);
    input.set(samples, this.input.length);
    const output = [];
    for (;;) {
      const place = this.next * this.from;
      const start = Math.floor(place / RATE) - this.reach + 1 - this.first;
      if (start + 2 * this.reach > input.length) {
        this.input = input.slice(Math.max(0, start));
        this.first += Math.max(0, start);
        return Float32Array.from(output);
      }
      const filter = this.filter(place % RATE);
      let sum = 0;
      for (let index = 0; index < filter.length; index++) sum += filter[index] * input[start + index];
      output.push(sum);
      this.next++;
    }
  }
}

const taper = Float64Array.from({ length: WINDOW }, (_, index) => (0.5 - 0.5 * Math.cos((2 * Math.PI * index) / (WINDOW - 1))) ** 0.85);
const cosine = Float64Array.from({ length: FFT / 2 }, (_, index) => Math.cos((2 * Math.PI * index) / FFT));
const sine = Float64Array.from({ length: FFT / 2 }, (_, index) => -Math.sin((2 * Math.PI * index) / FFT));
const mel = (frequency) => 1127 * Math.log(1 + frequency / 700);
/** Filtres triangulaires entre 20 et 7 600 Hz, régulièrement espacés pour l'oreille. */
const bands = Array.from({ length: BANDS }, (_, band) => {
  const low = mel(20);
  const width = (mel(RATE / 2 - 400) - low) / (BANDS + 1);
  const [left, center, right] = [0, 1, 2].map((side) => low + (band + side) * width);
  const weights = [];
  for (let bin = 0; bin < FFT / 2; bin++) {
    const place = mel((bin * RATE) / FFT);
    if (place > left && place < right) weights.push([bin, place <= center ? (place - left) / (center - left) : (right - place) / (right - center)]);
  }
  return weights;
});

/** Transformée de Fourier rapide de 512 valeurs, sur place. */
function transform(real, imaginary) {
  for (let index = 1, other = 0; index < FFT; index++) {
    let bit = FFT >> 1;
    for (; other & bit; bit >>= 1) other ^= bit;
    other ^= bit;
    if (index < other) {
      [real[index], real[other]] = [real[other], real[index]];
      [imaginary[index], imaginary[other]] = [imaginary[other], imaginary[index]];
    }
  }
  for (let size = 2; size <= FFT; size *= 2) {
    const half = size / 2;
    for (let start = 0; start < FFT; start += size) {
      for (let index = 0; index < half; index++) {
        const angle = (index * FFT) / size;
        const a = start + index;
        const b = a + half;
        const x = real[b] * cosine[angle] - imaginary[b] * sine[angle];
        const y = real[b] * sine[angle] + imaginary[b] * cosine[angle];
        real[b] = real[a] - x;
        imaginary[b] = imaginary[a] - y;
        real[a] += x;
        imaginary[a] += y;
      }
    }
  }
}

/** Énergie du son dans chaque bande, une colonne toutes les 10 ms (mêmes réglages que Kaldi, avec lequel le modèle a appris). */
class Spectrum {
  constructor() {
    this.samples = new Float32Array(0);
    this.first = 0;
    this.column = 0;
    this.real = new Float64Array(FFT);
    this.imaginary = new Float64Array(FFT);
  }
  push(samples) {
    const all = new Float32Array(this.samples.length + samples.length);
    all.set(this.samples);
    all.set(samples, this.samples.length);
    const columns = [];
    for (;;) {
      const start = this.column * SHIFT + SHIFT / 2 - WINDOW / 2;
      if (start + WINDOW > this.first + all.length) break;
      columns.push(this.measure(all, start - this.first));
      this.column++;
    }
    const keep = Math.max(0, this.column * SHIFT + SHIFT / 2 - WINDOW / 2 - this.first);
    this.samples = all.slice(keep);
    this.first += keep;
    return columns;
  }
  measure(samples, start) {
    const { real, imaginary } = this;
    real.fill(0);
    imaginary.fill(0);
    let mean = 0;
    for (let index = 0; index < WINDOW; index++) {
      // Avant le début du son, on lit la suite en miroir.
      const place = start + index;
      real[index] = samples[place < 0 ? -place - 1 : place];
      mean += real[index] / WINDOW;
    }
    for (let index = WINDOW - 1; index >= 0; index--) {
      const before = index > 0 ? real[index - 1] : real[0];
      real[index] = (real[index] - mean - 0.97 * (before - mean)) * taper[index];
    }
    transform(real, imaginary);
    return Float32Array.from(bands, (weights) => {
      let energy = 0;
      for (const [bin, weight] of weights) energy += weight * (real[bin] ** 2 + imaginary[bin] ** 2);
      return Math.log(Math.max(energy, 1.1920929e-7));
    });
  }
}

// ---------------------------------------------------------------- Reconnaissance

const zeros = ({ name, type, shape }) => {
  const size = shape.map((side) => (typeof side === "number" ? side : 1));
  const count = size.reduce((product, side) => product * side, 1);
  return [name, new ort.Tensor(type, type === "int64" ? new BigInt64Array(count) : new Float32Array(count), size)];
};

/** Écoute en cours : garde ce que l'encodeur a entendu et la phrase commencée. */
class Listener {
  constructor(model, { rate, cuts }, send) {
    this.model = model;
    this.send = send;
    this.resampler = new Resampler(rate);
    this.spectrum = new Spectrum();
    this.columns = [];
    this.states = Object.fromEntries(model.encoder.inputMetadata.filter(({ name }) => name !== "x").map(zeros));
    this.heard = 0;
    this.read = 0;
    /** Valeurs rendues par l'encodeur depuis le début, une toutes les 40 ms. */
    this.time = 0;
    /** Moments où l'élève a changé de question. Chaque phrase part avec le rang de la sienne. */
    this.cuts = cuts;
    this.part = 0;
    this.reset();
  }
  reset() {
    this.tokens = [];
    this.quiet = 0;
    this.context = null;
  }
  get text() {
    return this.tokens.map((token) => this.model.tokens[token]).join("").replaceAll("▁", " ").trim();
  }
  async push(samples) {
    const columns = this.spectrum.push(this.resampler.push(samples));
    this.heard += columns.length;
    this.columns.push(...columns);
    while (this.columns.length >= READ) await this.decode();
  }
  /** Fin de l'écoute : du silence, pour que les derniers mots sortent. */
  async finish() {
    const until = this.heard + 40;
    while (this.read < until) await this.push(new Float32Array(this.resampler.from / 10));
    this.close();
  }
  close() {
    if (this.text) this.send({ type: "final", text: this.text, part: this.part });
    this.reset();
  }
  async decode() {
    const x = new Float32Array(READ * BANDS);
    for (let column = 0; column < READ; column++) x.set(this.columns[column], column * BANDS);
    this.columns.splice(0, STEP);
    this.read += STEP;
    const { encoder_out: heard, ...states } = await this.model.encoder.run({ x: new ort.Tensor("float32", x, [1, READ, BANDS]), ...this.states });
    this.states = Object.fromEntries(Object.entries(states).map(([name, state]) => [name.replace("new_", ""), state]));
    const [, frames, width] = heard.dims;
    const before = this.tokens.length;
    let closed = false;
    for (let frame = 0; frame < frames; frame++) {
      while (this.time >= this.cuts[0]) {
        this.cuts.shift();
        this.close();
        this.part++;
        closed = true;
      }
      this.time++;
      this.context ??= await this.look();
      const { logit } = await this.model.joiner.run({
        encoder_out: new ort.Tensor("float32", heard.data.slice(frame * width, (frame + 1) * width), [1, width]),
        decoder_out: this.context,
      });
      const best = logit.data.indexOf(Math.max(...logit.data));
      if (best === 0 || best === this.model.unknown) {
        this.quiet++;
        if (this.quiet === PAUSE && this.tokens.length > 0) {
          this.close();
          closed = true;
        }
        continue;
      }
      this.quiet = 0;
      this.tokens.push(best);
      this.context = null;
    }
    if (this.tokens.length > 0 && (closed || this.tokens.length !== before)) this.send({ type: "partial", text: this.text, part: this.part });
  }
  /** Ce que le décodeur retient des deux derniers morceaux de mots. */
  async look() {
    const last = [-1, 0, ...this.tokens].slice(-2);
    const { decoder_out: context } = await this.model.decoder.run({ y: new ort.Tensor("int64", BigInt64Array.from(last, BigInt), [1, 2]) });
    return context;
  }
}

// ---------------------------------------------------------------- Messages

/** Lit un fichier du modèle : la copie de l'appareil, sinon le réseau, avec l'avancement et le contrôle de l'empreinte. */
async function read(lang, name, onBytes) {
  const { folder, files } = MODELS[lang];
  const [size, print] = files[name];
  const url = HOST + folder + name;
  const cache = await caches.open(CACHE + lang).catch(() => undefined);
  const saved = await cache?.match(url);
  if (saved) {
    onBytes(size);
    return new Uint8Array(await saved.arrayBuffer());
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const bytes = new Uint8Array(size);
  let done = 0;
  for (const reader = response.body.getReader(); ; ) {
    const { value, done: finished } = await reader.read();
    if (finished) break;
    if (done + value.length > size) throw new Error("taille");
    bytes.set(value, done);
    done += value.length;
    onBytes(value.length);
  }
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  if (done !== size || Array.from(hash, (byte) => byte.toString(16).padStart(2, "0")).join("") !== print) throw new Error("empreinte");
  // Pas de place, ou navigation privée : le modèle servira cette fois seulement.
  await cache?.put(url, new Response(bytes)).catch(() => undefined);
  return bytes;
}

async function load(lang) {
  ort = await import(`${ORT}ort.wasm.bundle.min.mjs`);
  ort.env.wasm.wasmPaths = ORT;
  ort.env.wasm.numThreads = 1;
  const total = Object.values(MODELS[lang].files).reduce((sum, [size]) => sum + size, 0);
  let done = 0;
  const onBytes = (count) => {
    done += count;
    self.postMessage({ type: "progress", value: done / total });
  };
  const files = {};
  for (const name of Object.keys(MODELS[lang].files)) files[name] = await read(lang, name, onBytes);
  const tokens = new TextDecoder().decode(files["tokens.txt"]).split("\n").map((line) => line.replace(/ \d+$/, ""));
  const parts = { tokens, unknown: tokens.indexOf("<unk>") };
  for (const part of ["joiner", "decoder", "encoder"]) {
    parts[part] = await ort.InferenceSession.create(files[`${part}.onnx`], { executionProviders: ["wasm"] });
  }
  return parts;
}

let model;
let listener;
/** Son reçu depuis le début de l'écoute, et moments où l'élève a changé de question. */
let clock;
/** Le son arrive parfois plus vite qu'il n'est traité : chaque message attend la fin du précédent. */
let queue = Promise.resolve();
const steps = {
  load: async ({ lang }) => {
    model = await load(lang);
    self.postMessage({ type: "ready" });
  },
  start: async ({ id, from }) => {
    if (model && from === clock) listener = new Listener(model, clock, (message) => self.postMessage({ ...message, id }));
  },
  audio: async ({ samples }) => listener?.push(samples),
  stop: async ({ id }) => {
    await listener?.finish();
    listener = undefined;
    self.postMessage({ type: "end", id });
  },
};

self.onmessage = ({ data }) => {
  if (data.type === "abort") {
    clock = undefined;
    listener = undefined;
    return;
  }
  if (data.type === "cut") {
    // Les mots sortent environ 0,3 s après avoir été dits : la coupure est décalée d'autant.
    clock?.cuts.push((25 * clock.samples) / clock.rate + 8);
    return;
  }
  if (data.type === "start") clock = data.from = { rate: data.rate, samples: 0, cuts: [] };
  if (data.type === "audio" && clock) clock.samples += data.samples.length;
  queue = queue.then(() => steps[data.type](data)).catch((error) => self.postMessage({ type: "error", stage: data.type, id: data.id, message: String(error) }));
};
