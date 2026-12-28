/* Transmet le son du micro à la page par petits paquets, sans rien garder. */
class Micro extends AudioWorkletProcessor {
  pack = new Float32Array(2048);
  size = 0;
  process([input]) {
    for (const value of input[0] ?? []) {
      this.pack[this.size++] = value;
      if (this.size < this.pack.length) continue;
      this.port.postMessage(this.pack, [this.pack.buffer]);
      this.pack = new Float32Array(2048);
      this.size = 0;
    }
    return true;
  }
}
registerProcessor("micro", Micro);
