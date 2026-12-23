// Turns the microphone into 16 kHz, 16-bit sound in 80 ms pieces.
class OralMic extends AudioWorkletProcessor {
  constructor() {
    super();
    this.step = sampleRate / 16000;
    this.out = new Int16Array(1280);
    this.n = 0;
    this.sum = 0;
    this.count = 0;
    this.at = 0;
  }
  process(inputs) {
    const ch = inputs[0][0];
    if (!ch) return true;
    for (const v of ch) {
      this.sum += v;
      this.count++;
      if (++this.at < this.step) continue;
      this.at -= this.step;
      const s = Math.max(-1, Math.min(1, this.sum / this.count));
      this.sum = this.count = 0;
      this.out[this.n++] = s * 32767;
      if (this.n === this.out.length) {
        this.port.postMessage(this.out.buffer, [this.out.buffer]);
        this.out = new Int16Array(1280);
        this.n = 0;
      }
    }
    return true;
  }
}
registerProcessor("oral-mic", OralMic);
