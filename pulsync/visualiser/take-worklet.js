// Hands the microphone's sound to the page in small pieces, each with the audio clock's own time (studio-take.js)
registerProcessor('take', class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(1024); this.n = 0; this.f = 0; }
  process(inputs) {
    const ch = inputs[0]; if (!ch.length) return true;
    if (!this.n) this.f = currentFrame;
    for (let i = 0; i < ch[0].length; i++) { let v = 0; for (const c of ch) v += c[i]; this.b[this.n++] = v / ch.length; }
    if (this.n >= 1024) { this.port.postMessage([this.f / sampleRate, this.b]); this.b = new Float32Array(1024); this.n = 0; }
    return true;
  }
});
