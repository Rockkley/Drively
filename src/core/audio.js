window.CityDrive = window.CityDrive || {};

(function () {
  const state = window.CityDrive.state;

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.started = false;
      this.master = null;
      this.reverbNode = null;
      this.reverbWet = null;
      this.engineOsc1 = null;
      this.engineOsc2 = null;
      this.engineOsc3 = null;
      this.engineFilter = null;
      this.engineGain = null;
      this.rainGain = null;
      this.screechGain = null;
      this.rumbleGain = null;
      this.tireFilter = null;
      this.tireGain = null;
      this.noiseBuf = null;
      this.lastDopplerAt = 0;
    }

    createReverbImpulse(duration = 1.15, decay = 2.8) {
      const rate = this.ctx.sampleRate;
      const length = Math.floor(rate * duration);
      const impulse = this.ctx.createBuffer(2, length, rate);
      for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch);
        for (let i = 0; i < length; i++) {
          const env = Math.pow(1 - i / length, decay);
          // Slight early slapback echo characteristic of a steel/concrete bridge
          const slap = (i > rate * 0.08 && i < rate * 0.11) ? 0.45 : 1.0;
          data[i] = (Math.random() * 2 - 1) * env * slap;
        }
      }
      return impulse;
    }

    createPanner(panX) {
      if (this.ctx && typeof this.ctx.createStereoPanner === 'function') {
        const p = this.ctx.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, panX));
        return p;
      }
      return null;
    }

    init() {
      if (this.started) {
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = state.muted ? 0 : 0.56;
        this.master.connect(this.ctx.destination);

        // Shared bridge reverb / echo bus
        this.reverbNode = this.ctx.createConvolver();
        this.reverbNode.buffer = this.createReverbImpulse(2.35, 1.9);
        this.reverbWet = this.ctx.createGain();
        this.reverbWet.gain.value = 0.0;
        this.reverbNode.connect(this.reverbWet);
        this.reverbWet.connect(this.master);

        const len = this.ctx.sampleRate * 2;
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

        this.engineFilter = this.ctx.createBiquadFilter();
        this.engineFilter.type = 'lowpass';
        this.engineFilter.frequency.value = 280;
        this.engineFilter.Q.value = 2.2;

        this.engineGain = this.ctx.createGain();
        this.engineGain.gain.value = 0.065;

        this.engineOsc1 = this.ctx.createOscillator();
        this.engineOsc1.type = 'sawtooth';
        this.engineOsc1.frequency.value = 60;

        this.engineOsc2 = this.ctx.createOscillator();
        this.engineOsc2.type = 'triangle';
        this.engineOsc2.frequency.value = 120;

        this.engineOsc3 = this.ctx.createOscillator();
        this.engineOsc3.type = 'square';
        this.engineOsc3.frequency.value = 30;

        this.engineOsc1.connect(this.engineFilter);
        this.engineOsc2.connect(this.engineFilter);
        const g3 = this.ctx.createGain();
        g3.gain.value = 0.24;
        this.engineOsc3.connect(g3);
        g3.connect(this.engineFilter);
        this.engineFilter.connect(this.engineGain);
        this.engineGain.connect(this.master);
        this.engineGain.connect(this.reverbNode);
        this.engineOsc1.start();
        this.engineOsc2.start();
        this.engineOsc3.start();

        // Surface-specific tire noise loop
        const tireSrc = this.ctx.createBufferSource();
        tireSrc.buffer = this.noiseBuf;
        tireSrc.loop = true;
        this.tireFilter = this.ctx.createBiquadFilter();
        this.tireFilter.type = 'bandpass';
        this.tireFilter.frequency.value = 540;
        this.tireFilter.Q.value = 0.85;
        this.tireGain = this.ctx.createGain();
        this.tireGain.gain.value = 0;
        tireSrc.connect(this.tireFilter);
        this.tireFilter.connect(this.tireGain);
        this.tireGain.connect(this.master);
        tireSrc.start();

        const rainSrc = this.ctx.createBufferSource();
        rainSrc.buffer = this.noiseBuf;
        rainSrc.loop = true;
        const rainFilter = this.ctx.createBiquadFilter();
        rainFilter.type = 'bandpass';
        rainFilter.frequency.value = 1150;
        rainFilter.Q.value = 0.55;
        this.rainGain = this.ctx.createGain();
        this.rainGain.gain.value = 0;
        rainSrc.connect(rainFilter);
        rainFilter.connect(this.rainGain);
        this.rainGain.connect(this.master);
        rainSrc.start();

        const scrSrc = this.ctx.createBufferSource();
        scrSrc.buffer = this.noiseBuf;
        scrSrc.loop = true;
        const scrFilter = this.ctx.createBiquadFilter();
        scrFilter.type = 'bandpass';
        scrFilter.frequency.value = 2250;
        scrFilter.Q.value = 9;
        this.screechGain = this.ctx.createGain();
        this.screechGain.gain.value = 0;
        scrSrc.connect(scrFilter);
        scrFilter.connect(this.screechGain);
        this.screechGain.connect(this.master);
        this.screechGain.connect(this.reverbNode);
        scrSrc.start();

        const rmbOsc = this.ctx.createOscillator();
        rmbOsc.type = 'square';
        rmbOsc.frequency.value = 46;
        const rmbFilter = this.ctx.createBiquadFilter();
        rmbFilter.type = 'lowpass';
        rmbFilter.frequency.value = 110;
        this.rumbleGain = this.ctx.createGain();
        this.rumbleGain.gain.value = 0;
        rmbOsc.connect(rmbFilter);
        rmbFilter.connect(this.rumbleGain);
        this.rumbleGain.connect(this.master);
        rmbOsc.start();

        this.started = true;
      } catch {}
    }

    setMuted(m) {
      if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.56, this.ctx.currentTime, 0.05);
    }

    update(kmh, gear, nitro, rainAmt, braking, steerAmt, onCurb, active, envOpts) {
      if (!this.started || !this.ctx) return;
      const now = this.ctx.currentTime;
      if (!active) {
        this.engineGain.gain.setTargetAtTime(0.02, now, 0.12);
        this.screechGain.gain.setTargetAtTime(0, now, 0.08);
        this.rumbleGain.gain.setTargetAtTime(0, now, 0.08);
        if (this.tireGain) this.tireGain.gain.setTargetAtTime(0, now, 0.12);
        if (this.reverbWet) this.reverbWet.gain.setTargetAtTime(0.0, now, 0.15);
        const _inTunIdle = (envOpts && envOpts.biome ? envOpts.biome : state.currentBiome) === 'tunnel';
        this.rainGain.gain.setTargetAtTime(_inTunIdle ? 0 : rainAmt * 0.12, now, 0.25);
        return;
      }
      const snowAmt = envOpts && envOpts.snowAmt ? envOpts.snowAmt : 0;
      const biome = envOpts && envOpts.biome ? envOpts.biome : state.currentBiome;
      const inTunnel = biome === 'tunnel';
      const onBridge = biome === 'bridge' || biome === 'broken_bridge';
      const isMoto = state.vehicleType === 'moto';

      const norm = Math.min(1, kmh / 270);
      const gearMod = ((kmh % 42) / 42);
      const motoPitch = isMoto ? 1.48 : 1.0;
      const baseFreq = (50 + norm * 86 + gearMod * 46 + (nitro ? 42 : 0)) * motoPitch;
      this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.05);
      this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.99, now, 0.05);
      this.engineOsc3.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.05);
      this.engineFilter.frequency.setTargetAtTime((240 + norm * 720 + (nitro ? 460 : 0)) * (isMoto ? 1.25 : 1.0), now, 0.07);
      this.engineGain.gain.setTargetAtTime(0.058 + norm * 0.1 + (nitro ? 0.058 : 0), now, 0.08);

      // Bridge reverb / subtle metallic echo
      if (this.reverbWet) {
        const targetWet = biome === 'tunnel' ? 1.18 : onBridge ? 0.36 : (biome === 'mountains' ? 0.14 : (biome === 'city' ? 0.08 : 0.02));
        const curWet = this.reverbWet.gain.value;
        // Fast entry into tunnel acoustics (0.22s), smooth long acoustic tail when exiting (1.25s)
        const tau = targetWet > curWet ? 0.22 : (this._prevInTunnel || curWet > 0.45 ? 1.25 : 0.65);
        this.reverbWet.gain.setTargetAtTime(targetWet, now, tau);
        this._prevInTunnel = (biome === 'tunnel');
      }

      // Surface-specific tire rolling noise
      if (this.tireGain && this.tireFilter) {
        let tireFreq = 520 + norm * 320;
        let tireQ = 0.85;
        let tireVol = norm * (isMoto ? 0.032 : 0.052);
        if (onCurb) {
          tireFreq = 190 + norm * 110;
          tireQ = 1.4;
          tireVol = norm * 0.095;
        } else if (!inTunnel && snowAmt > 0.35) {
          // Soft muffled snow crunch
          tireFreq = 270 + norm * 190;
          tireQ = 1.15;
          tireVol = norm * 0.075;
        } else if (!inTunnel && rainAmt > 0.25) {
          // Sizzling wet asphalt spray
          tireFreq = 1350 + norm * 850;
          tireQ = 0.62;
          tireVol = norm * (0.068 + rainAmt * 0.055);
        } else if (onBridge) {
          // Hollow resonant steel/concrete bridge deck hum
          tireFreq = 240 + norm * 140;
          tireQ = 3.2;
          tireVol = norm * 0.078;
        }
        this.tireFilter.frequency.setTargetAtTime(tireFreq, now, 0.12);
        this.tireFilter.Q.setTargetAtTime(tireQ, now, 0.12);
        this.tireGain.gain.setTargetAtTime(kmh > 10 ? tireVol : 0, now, 0.12);
      }

      this.rainGain.gain.setTargetAtTime(inTunnel ? 0 : rainAmt * 0.22, now, 0.25);
      const screech = (braking && kmh > 65 ? 0.065 : 0) + (Math.abs(steerAmt) > 0.68 && kmh > 100 ? 0.055 : 0);
      this.screechGain.gain.setTargetAtTime(screech, now, 0.04);
      this.rumbleGain.gain.setTargetAtTime(onCurb && kmh > 30 ? 0.11 : 0, now, 0.04);
    }

    playDopplerPass(relSpeed = 30, panX = 0, isOncoming = false) {
      if (!this.started || !this.ctx || state.muted) return;
      const nowMs = performance.now();
      if (nowMs - this.lastDopplerAt < 110) return;
      this.lastDopplerAt = nowMs;

      const now = this.ctx.currentTime;
      const speedNorm = Math.max(0.45, Math.min(1.6, relSpeed / 42));
      const dur = Math.max(0.24, Math.min(0.56, 0.48 / speedNorm));

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;

      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      const highF = (isOncoming ? 1150 : 760) * speedNorm;
      const lowF = (isOncoming ? 190 : 155) * speedNorm;
      f.frequency.setValueAtTime(highF, now);
      f.frequency.exponentialRampToValueAtTime(Math.max(90, lowF), now + dur);
      f.Q.value = isOncoming ? 1.85 : 1.35;

      const g = this.ctx.createGain();
      const peak = (isOncoming ? 0.24 : 0.14) * Math.min(1.25, speedNorm);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(peak, now + dur * 0.32);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.04);

      const panner = this.createPanner(panX);
      src.connect(f);
      f.connect(g);
      if (panner) {
        g.connect(panner);
        panner.connect(this.master);
        panner.connect(this.reverbNode);
      } else {
        g.connect(this.master);
        g.connect(this.reverbNode);
      }
      src.start(now);
      src.stop(now + dur + 0.06);
    }

    playEmergencySiren(panX = 0, proximity = 0.7, dopplerShift = 1.0) {
      if (!this.started || !this.ctx || state.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const f1 = 680 * dopplerShift;
      const f2 = 960 * dopplerShift;
      osc.frequency.setValueAtTime(f1, now);
      osc.frequency.linearRampToValueAtTime(f2, now + 0.28);
      osc.frequency.linearRampToValueAtTime(f1, now + 0.56);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1100 * dopplerShift;
      filter.Q.value = 1.6;

      const g = this.ctx.createGain();
      const vol = Math.max(0.015, Math.min(0.16, 0.14 * proximity));
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.06);
      g.gain.setValueAtTime(vol, now + 0.48);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

      const panner = this.createPanner(panX);
      osc.connect(filter);
      filter.connect(g);
      if (panner) {
        g.connect(panner);
        panner.connect(this.master);
        panner.connect(this.reverbNode);
      } else {
        g.connect(this.master);
        g.connect(this.reverbNode);
      }
      osc.start(now);
      osc.stop(now + 0.64);
    }

    playShiftPop() {
      if (!this.started || !this.ctx || state.muted) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(520, now);
      f.frequency.exponentialRampToValueAtTime(140, now + 0.14);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      src.connect(f); f.connect(g); g.connect(this.master); g.connect(this.reverbNode);
      src.start(now); src.stop(now + 0.17);
    }

    playWhoosh(pitch = 1) {
      if (!this.started || !this.ctx || state.muted) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(340 * pitch, now);
      f.frequency.exponentialRampToValueAtTime(1750 * pitch, now + 0.11);
      f.frequency.exponentialRampToValueAtTime(210 * pitch, now + 0.34);
      f.Q.value = 1.7;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.22, now + 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      src.connect(f); f.connect(g); g.connect(this.master); g.connect(this.reverbNode);
      src.start(now); src.stop(now + 0.38);
    }

    playThunder() {
      if (!this.started || !this.ctx || state.muted) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(195, now);
      f.frequency.exponentialRampToValueAtTime(48, now + 1.9);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.38, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, now + 2.3);
      src.connect(f); f.connect(g); g.connect(this.master);
      src.start(now); src.stop(now + 2.4);
    }

    playCrash() {
      if (!this.started || !this.ctx || state.muted) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(920, now);
      f.frequency.exponentialRampToValueAtTime(85, now + 0.62);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.55, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.66);
      src.connect(f); f.connect(g); g.connect(this.master); g.connect(this.reverbNode);
      src.start(now); src.stop(now + 0.68);
    }

    playScrape(strength = 0.6) {
      if (!this.started || !this.ctx || state.muted) return;
      const nowMs = performance.now();
      if (this._lastScrapeAt && nowMs - this._lastScrapeAt < 95) return;
      this._lastScrapeAt = nowMs;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(1650 + Math.random() * 550, now);
      f.frequency.exponentialRampToValueAtTime(720, now + 0.14);
      f.Q.value = 3.2;
      const g = this.ctx.createGain();
      const vol = Math.min(0.28, 0.11 + strength * 0.14);
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      src.connect(f); f.connect(g); g.connect(this.master);
      src.start(now); src.stop(now + 0.18);
    }

    playConeHit() {
      if (!this.started || !this.ctx || state.muted) return;
      const now = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(260, now);
      o.frequency.exponentialRampToValueAtTime(95, now + 0.11);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      o.connect(g); g.connect(this.master);
      o.start(now); o.stop(now + 0.14);
    }

    playClick() {
      if (!this.started || !this.ctx || state.muted) return;
      const now = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(640, now);
      o.frequency.exponentialRampToValueAtTime(430, now + 0.055);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      o.connect(g); g.connect(this.master);
      o.start(now); o.stop(now + 0.07);
    }

    playPickup() {
      if (!this.started || !this.ctx || state.muted) return;
      const now = this.ctx.currentTime;
      [660, 880, 1320].forEach((fr, i) => {
        const o = this.ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(fr, now + i * 0.05);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now + i * 0.05);
        g.gain.linearRampToValueAtTime(0.11, now + i * 0.05 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.15);
        o.connect(g); g.connect(this.master);
        o.start(now + i * 0.05); o.stop(now + i * 0.05 + 0.17);
      });
    }

    playSiren() {
      if (!this.started || !this.ctx || state.muted) return;
      const now = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(880, now);
      o.frequency.linearRampToValueAtTime(1320, now + 0.3);
      o.frequency.linearRampToValueAtTime(880, now + 0.6);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.13, now + 0.05);
      g.gain.linearRampToValueAtTime(0.13, now + 0.55);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      o.connect(g); g.connect(this.master); g.connect(this.reverbNode);
      o.start(now); o.stop(now + 0.7);
    }

    // Synthesized turbo blow-off flutter & subtle exhaust pop on throttle lift-off
    playTurboFlutter(intensity = 0.8) {
      if (!this.started || !this.ctx || state.muted || !this.noiseBuf) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(1650 + Math.random() * 250, now);
      flt.frequency.exponentialRampToValueAtTime(620, now + 0.28);
      flt.Q.value = 3.2;
      const g = this.ctx.createGain();
      const v = Math.min(0.11, 0.055 * intensity);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(v, now + 0.025);
      g.gain.exponentialRampToValueAtTime(v * 0.35, now + 0.08);
      g.gain.exponentialRampToValueAtTime(v * 0.72, now + 0.13);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
      src.connect(flt); flt.connect(g); g.connect(this.master);
      src.start(now); src.stop(now + 0.32);

      // Subtle exhaust backfire pop
      if (intensity > 0.65 && Math.random() > 0.35) {
        const p = this.ctx.createOscillator();
        p.type = 'triangle';
        p.frequency.setValueAtTime(115 + Math.random() * 25, now + 0.03);
        p.frequency.exponentialRampToValueAtTime(42, now + 0.11);
        const pg = this.ctx.createGain();
        pg.gain.setValueAtTime(0.06 * intensity, now + 0.03);
        pg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        p.connect(pg); pg.connect(this.master);
        p.start(now + 0.03); p.stop(now + 0.13);
      }
    }

    // Stereo-panned Doppler passing traffic whoosh
    playPassBy(panX = 0, relSpeedNorm = 0.7) {
      if (!this.started || !this.ctx || state.muted || !this.noiseBuf) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(980 + relSpeedNorm * 420, now);
      flt.frequency.exponentialRampToValueAtTime(240 + relSpeedNorm * 80, now + 0.36);
      flt.Q.value = 1.6;
      const g = this.ctx.createGain();
      const peak = Math.min(0.14, 0.06 + relSpeedNorm * 0.075);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      if (this.ctx.createStereoPanner) {
        const panner = this.ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-0.95, Math.min(0.95, panX)), now);
        src.connect(flt); flt.connect(g); g.connect(panner); panner.connect(this.master);
      } else {
        src.connect(flt); flt.connect(g); g.connect(this.master);
      }
      src.start(now); src.stop(now + 0.40);
    }
  }

  window.CityDrive.audio = new SoundEngine();
})();
