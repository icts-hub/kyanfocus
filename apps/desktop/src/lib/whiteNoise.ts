/**
 * Pure offline procedural WebAudio White Noise engine (Rain & Library Room Tone).
 * Zero external audio assets, zero latency, zero ongoing cost.
 */

export type NoisePreset = 'off' | 'rain' | 'library';

class ProceduralWhiteNoiseEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private currentPreset: NoisePreset = 'off';
  private volume = 0.25;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public start(preset: NoisePreset, volume = this.volume): void {
    this.stop();
    this.currentPreset = preset;
    this.volume = volume;
    if (preset === 'off') return;

    const ctx = this.ensureContext();
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 4; // 4-second seamless buffer
    const buffer = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        if (preset === 'rain') {
          // Pink-tinted rain texture with gentle micro-drop modulation
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
          b6 = white * 0.115926;
          data[i] = pink;
        } else {
          // Warm low-passed brown noise for quiet library room ambience
          lastOut = (lastOut + 0.02 * white) / 1.02;
          data[i] = lastOut * 2.2;
        }
      }
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = preset === 'rain' ? 'bandpass' : 'lowpass';
    filter.frequency.value = preset === 'rain' ? 1100 : 340;
    filter.Q.value = preset === 'rain' ? 0.55 : 0.7;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.01, volume * 0.6), ctx.currentTime + 0.35);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    this.sourceNode = src;
    this.masterGain = gain;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(Math.max(0.001, this.volume * 0.6), this.ctx.currentTime, 0.08);
    }
  }

  public stop(): void {
    if (this.sourceNode) {
      try {
        this.sourceNode.stop();
        this.sourceNode.disconnect();
      } catch {
        // already stopped
      }
      this.sourceNode = null;
    }
    this.currentPreset = 'off';
  }

  public getPreset(): NoisePreset {
    return this.currentPreset;
  }
}

export const whiteNoiseEngine = new ProceduralWhiteNoiseEngine();
