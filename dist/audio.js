export const NOTE_NAMES = [
  'До',
  'До♯',
  'Ре',
  'Ре♯',
  'Ми',
  'Фа',
  'Фа♯',
  'Соль',
  'Соль♯',
  'Ля',
  'Ля♯',
  'Си',
  'До'
];
export const BASS_KEY_BINDINGS = ['A', 'W', 'S', 'E', 'D', 'F', 'T', 'G', 'Y', 'H', 'U', 'J', 'K'];
export const LEAD_KEY_BINDINGS = ['Z', '2', 'X', '3', 'C', 'V', '5', 'B', '6', 'N', '7', 'M', ','];
export const VOICE_CONFIG = [
  { title: 'Бас', root: 36, rhythm: [1, 0, 0, 0, 0, 1, 0, 0], presetNote: 2 },
  { title: 'Мелодия', root: 60, rhythm: [0, 1, 0, 1, 0, 1, 0, 1], presetNote: 2 }
];
const AUTO_PHASES = [
  {
    title: 'Вступление',
    low: 0.61,
    high: 0.41,
    stride: [1, 3],
    notes: [
      [2, 2, 2, 5],
      [9, 9, 7, 5]
    ]
  },
  {
    title: 'Развитие',
    low: 0.82,
    high: 0.72,
    stride: [1, 2],
    notes: [
      [2, 2, 5, 0],
      [9, 12, 7, 5]
    ]
  },
  {
    title: 'Кульминация',
    low: 1,
    high: 0.96,
    stride: [1, 1],
    notes: [
      [2, 2, 5, 0],
      [9, 12, 10, 7]
    ]
  },
  {
    title: 'Завершение',
    low: 0.58,
    high: 0.43,
    stride: [2, 2],
    notes: [
      [5, 0, 2, 2],
      [9, 7, 5, 2]
    ]
  }
];
const RHYTHM_PRESETS = [
  [
    [1, 0, 0, 1, 1, 0, 0, 1],
    [0, 1, 0, 0, 1, 0, 1, 0]
  ],
  [
    [1, 0, 1, 0, 1, 0, 1, 0],
    [0, 1, 0, 1, 0, 1, 0, 1]
  ],
  [
    [1, 0, 0, 1, 0, 0, 1, 0],
    [0, 0, 1, 0, 1, 0, 0, 1]
  ],
  [
    [1, 0, 0, 0, 1, 0, 1, 0],
    [0, 1, 0, 0, 0, 1, 1, 0]
  ]
];

const LEAD_PITCH_PATTERN = [0, 12, 0, 6, 0, 3, 0, 10, 0, 7, 0, 1, 0, 12, 0, 6];
const BASS_PITCH_PATTERN = [0, 0, 0, 1, 0, -5, -5, 0, -2, 0, 0, 0, 0, 3, 3, 0];
const WAVEFORM_COUNT = 3;

function plateResponse(ac) {
  const size = Math.floor(ac.sampleRate * 2.35);
  const buffer = ac.createBuffer(2, size, ac.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel);
    const predelay = ac.sampleRate * (channel === 0 ? 0.016 : 0.024);
    let filtered = 0;
    for (let i = 0; i < size; i++) {
      filtered = 0.53 * filtered + 0.47 * (Math.random() * 2 - 1);
      const envelope = i < predelay ? 0 : (1 - i / size) ** 3.1 * Math.min(1, (i - predelay) / 380);
      samples[i] = filtered * envelope;
    }
  }
  return buffer;
}

function organicBed(ac) {
  // A seamless full-width chamber made of slowly drifting, unpitched air
  // and a very distant D/A resonance. No periodic pulse or overt ringing.
  const seconds = 16,
    size = Math.round(ac.sampleRate * seconds),
    tau = Math.PI * 2;
  const buffer = ac.createBuffer(2, size, ac.sampleRate);
  const modes = Array.from({ length: 19 }, (_, k) => ({
    bin: Math.round(seconds * (248 + 13.6 * k + 41 * Math.sin(k * 12.73))),
    phase: Math.sin(k * 21.7) * Math.PI,
    amp: 0.0048 / (1 + k * 0.05)
  }));
  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch),
      side = ch === 0 ? -1 : 1;
    for (let i = 0; i < size; i++) {
      const t = (tau * i) / size;
      let air = 0;
      for (let k = 0; k < modes.length; k++) {
        const { bin, phase, amp } = modes[k];
        air +=
          amp *
          (0.55 + 0.45 * Math.sin(t * (1 + (k % 3)) + phase)) *
          Math.sin(t * bin + phase + 0.55 * side + 0.33 * Math.sin(t * 3 + phase));
      }
      const root = Math.sin(t * Math.round(seconds * 146.83) + 0.19 * Math.sin(t) + side * 0.13);
      const fifth = Math.sin(t * Math.round(seconds * 220) + side * 0.4 + 0.3 * Math.sin(2 * t));
      out[i] = air + 0.009 * root * (0.5 + 0.5 * Math.cos(t)) + 0.007 * fifth;
    }
  }
  return buffer;
}

/**
 * An original industrial kit with a hard, short kick, cracking snare,
 * and metallic textures.
 */
function makeDrumKit(ac) {
  const tau = Math.PI * 2;
  const create = (seconds, fn, seed) => {
    const n = Math.round(ac.sampleRate * seconds);
    const buffer = ac.createBuffer(1, n, ac.sampleRate);
    const output = buffer.getChannelData(0);
    let fast = 0,
      slow = 0;
    for (let i = 0; i < n; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = seed / 2147483648 - 1;
      fast += 0.42 * (noise - fast);
      slow += 0.055 * (noise - slow);
      const t = i / ac.sampleRate;
      const attack = Math.min(1, t / 0.0018);
      const end = Math.min(1, (n - 1 - i) / 160);
      output[i] = fn(t, fast - slow, noise - fast) * attack * end;
    }
    return buffer;
  };
  return {
    kick: create(
      0.32,
      (t, band) =>
        0.68 * Math.sin(tau * (44 * t + 37 * 0.027 * (1 - Math.exp(-t / 0.027)))) * Math.exp(-t / 0.064) +
        0.31 * band * Math.exp(-t / 0.018),
      1751
    ),
    snare: create(
      0.21,
      (t, band) =>
        0.78 * band * (Math.exp(-t / 0.085) + 0.52 * Math.exp(-Math.abs(t - 0.014) / 0.012)) +
        0.085 * Math.sin(tau * 178 * t) * Math.exp(-t / 0.042),
      45381
    ),
    hat: create(0.105, (t, band, upper) => (0.17 * band + 0.22 * upper) * Math.exp(-t / 0.029), 85921),
    tick: create(
      0.085,
      (t, band) =>
        (0.06 * Math.sin(tau * 1067 * t) + 0.085 * Math.sin(tau * 2761 * t) + 0.22 * band) *
        Math.exp(-t / 0.021),
      6911
    )
  };
}

export class Synth {
  constructor(onFrame) {
    this.onFrame = onFrame;
    this.bpm = 118;
    this.volume = 0.84;
    this.bedEnabled = true;
    this.bedLevel = 0.66;
    this.userBed = null;
    this.bedName = 'ORIGINAL';
    this.bedSource = null;
    this.effects = { filter: 0.82, delay: 0.47, dirt: 0.04 };
    this.pattern = VOICE_CONFIG.map((voice) => voice.rhythm.map(Boolean));
    this.notes = VOICE_CONFIG.map((voice) => voice.presetNote);
    this.octave = [0, 0];
    this.muted = [false, false];
    this.voiceVolume = [0.73, 0.78];
    this.pitchPatterns = [BASS_PITCH_PATTERN.slice(), LEAD_PITCH_PATTERN.slice()];
    this.pitchEdited = [false, false];
    this.wave = [0, 0];
    this.auto = false;
    this.running = false;
    this.frames = [];
    this.scheduled = new Set();
    this.patternIndex = 0;
  }

  async unlock() {
    if (!this.ctx) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) throw new Error('В этом браузере нет Web Audio.');
      this.ctx = new Context();
      this.createGraph();
    }
    if (this.ctx.state !== 'running') await this.ctx.resume();
  }

  createGraph() {
    const ac = this.ctx;
    this.output = ac.createGain();
    this.output.gain.value = this.volume * 0.82;
    const limiter = ac.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.knee.value = 9;
    limiter.ratio.value = 6;
    this.output.connect(limiter).connect(ac.destination);
    // Expose the mastered stereo signal for recording and verification.
    this.recordOutput = limiter;
    this.scopes = [ac.createAnalyser(), ac.createAnalyser(), ac.createAnalyser()];
    for (const scope of this.scopes) scope.fftSize = 1024;
    this.scopeData = this.scopes.map((scope) => new Float32Array(scope.fftSize));

    const bass = ac.createGain();
    const lowpass = ac.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.Q.value = 0.72;
    const left = ac.createStereoPanner();
    left.pan.value = -0.18;
    const dirtGain = ac.createGain();
    const saturator = ac.createWaveShaper();
    saturator.curve = Float32Array.from(
      { length: 513 },
      (_, i) => Math.tanh((i / 256 - 1) * 1.95) / Math.tanh(1.95)
    );
    saturator.oversample = '2x';
    const bassDry = ac.createGain();
    const bassWet = ac.createGain();
    bass.connect(lowpass);
    lowpass.connect(bassDry).connect(left);
    // Keep the low fundamental clean; only saturate the upper register.
    const highpass = ac.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 165;
    const cabinet = ac.createBiquadFilter();
    cabinet.type = 'lowpass';
    cabinet.frequency.value = 3900;
    lowpass
      .connect(highpass)
      .connect(dirtGain)
      .connect(saturator)
      .connect(cabinet)
      .connect(bassWet)
      .connect(left);
    const bassOut = ac.createGain();
    left.connect(bassOut);
    bassOut.connect(this.scopes[0]).connect(this.output);

    const lead = ac.createGain();
    const tone = ac.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 6800;
    const right = ac.createStereoPanner();
    right.pan.value = 0.31;
    const echo = ac.createDelay(1);
    echo.delayTime.value = 0.326;
    const feedback = ac.createGain();
    feedback.gain.value = 0.21;
    const echoFilter = ac.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.value = 3600;
    const wet = ac.createGain();
    const returnPan = ac.createStereoPanner();
    returnPan.pan.value = -0.44;
    const leadOut = ac.createGain();
    const leadCut = ac.createBiquadFilter();
    leadCut.type = 'highpass';
    leadCut.frequency.value = 185;
    tone.connect(leadCut).connect(right).connect(leadOut);
    leadOut.connect(this.scopes[1]).connect(this.output);
    tone.connect(echo).connect(echoFilter);
    echoFilter.connect(wet).connect(returnPan).connect(leadOut);
    echoFilter.connect(feedback).connect(echo);
    const echoWide = ac.createDelay(1);
    echoWide.delayTime.value = 0.36;
    const wetWide = ac.createGain(),
      widePan = ac.createStereoPanner();
    widePan.pan.value = 0.62;
    echoFilter.connect(echoWide).connect(wetWide).connect(widePan).connect(leadOut);
    this.echoWide = echoWide;
    this.wetWide = wetWide;
    lead.connect(tone);
    const space = ac.createConvolver();
    space.buffer = plateResponse(ac);
    const roomCut = ac.createBiquadFilter();
    roomCut.type = 'highpass';
    roomCut.frequency.value = 355;
    const ambience = ac.createGain();
    ambience.gain.value = 0.2;
    tone.connect(space).connect(roomCut).connect(ambience).connect(leadOut);

    // Third input is independent of the two editable synth voices.
    this.bedGain = ac.createGain();
    this.bedGain.gain.value = this.bedEnabled ? this.bedLevel : 0;
    this.bedGain.connect(this.scopes[2]).connect(this.output);
    this.originalBed = organicBed(ac);
    this.drumKit = makeDrumKit(ac);
    this.drumBus = ac.createGain();
    this.drumBus.gain.value = 0;
    this.drumBus.connect(this.bedGain);
    this.textureBus = ac.createGain();
    this.textureBus.gain.value = 0.9;
    const textureHP = ac.createBiquadFilter();
    textureHP.type = 'highpass';
    textureHP.frequency.value = 180;
    const textureRoom = ac.createConvolver();
    textureRoom.buffer = plateResponse(ac);
    const textureWet = ac.createGain();
    textureWet.gain.value = 0.33;
    const textureDelay = ac.createDelay(1);
    textureDelay.delayTime.value = 0.39;
    const textureEcho = ac.createGain();
    textureEcho.gain.value = 0.32;
    const texturePan = ac.createStereoPanner();
    texturePan.pan.value = -0.65;
    this.textureBus.connect(textureHP).connect(this.drumBus);
    textureHP.connect(textureRoom).connect(textureWet).connect(this.drumBus);
    textureHP.connect(textureDelay).connect(textureEcho).connect(texturePan).connect(this.drumBus);
    this.textureDelay = textureDelay;
    this.grainBuffer = ac.createBuffer(1, Math.round(ac.sampleRate * 0.21), ac.sampleRate);
    const grain = this.grainBuffer.getChannelData(0);
    let seed = 91373,
      smooth = 0;
    for (let i = 0; i < grain.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = seed / 2147483648 - 1;
      smooth += 0.24 * (noise - smooth);
      const u = i / grain.length;
      grain[i] = (noise - smooth) * Math.sin(Math.PI * u) ** 2 * 0.45;
    }
    this.channel = [bass, lead];
    this.voiceOutputs = [bassOut, leadOut];
    this.voiceOutputs.forEach((node, v) => (node.gain.value = this.muted[v] ? 0 : this.voiceVolume[v]));
    this.lowpass = lowpass;
    this.echo = echo;
    this.wet = wet;
    this.bassDry = bassDry;
    this.bassWet = bassWet;
    this.dirtGain = dirtGain;
    for (const effect of Object.keys(this.effects)) this.applyEffect(effect);
    this.setTempo(this.bpm);
  }

  applyEffect(name) {
    if (!this.ctx) return;
    const value = this.effects[name];
    const now = this.ctx.currentTime;
    if (name === 'filter') this.lowpass.frequency.setTargetAtTime(115 * 42 ** value, now, 0.046);
    if (name === 'delay') {
      this.wet.gain.setTargetAtTime(value * 0.7, now, 0.055);
      this.wetWide.gain.setTargetAtTime(value * 0.23, now, 0.055);
    }
    if (name === 'dirt') {
      this.dirtGain.gain.setTargetAtTime(1 + value * 2.7, now, 0.04);
      this.bassWet.gain.setTargetAtTime(value * 0.48, now, 0.04);
      this.bassDry.gain.setTargetAtTime(1 - value * 0.32, now, 0.04);
    }
  }

  setEffect(name, value) {
    this.effects[name] = value;
    this.applyEffect(name);
  }

  setTempo(value) {
    this.bpm = value;
    if (this.ctx) {
      this.echo.delayTime.setTargetAtTime(30 / value, this.ctx.currentTime, 0.075);
      this.textureDelay.delayTime.setTargetAtTime(45 / value, this.ctx.currentTime, 0.075);
      this.echoWide.delayTime.setTargetAtTime(45 / value, this.ctx.currentTime, 0.075);
    }
  }

  setBedLevel(value) {
    this.bedLevel = Math.max(0, Math.min(1, Number(value)));
    if (this.bedGain)
      this.bedGain.gain.setTargetAtTime(this.bedEnabled ? this.bedLevel : 0, this.ctx.currentTime, 0.035);
  }

  toggleBed() {
    this.bedEnabled = !this.bedEnabled;
    this.setBedLevel(this.bedLevel);
  }

  startBed(time = this.ctx.currentTime + 0.015) {
    this.stopBed();
    const source = this.ctx.createBufferSource(),
      fade = this.ctx.createGain();
    source.buffer = this.userBed || this.originalBed;
    source.loop = true;
    source.playbackRate.value = 1;
    fade.gain.setValueAtTime(0, time);
    fade.gain.linearRampToValueAtTime(this.userBed ? 0.62 : 0.49, time + (this.userBed ? 0.055 : 0.45));
    source.connect(fade).connect(this.bedGain);
    source.onended = () => {
      source.disconnect();
      fade.disconnect();
    };
    source.start(time);
    this.drumBus.gain.setTargetAtTime(this.userBed ? 0 : 1, time, 0.012);
    this.bedSource = source;
    this.bedFade = fade;
  }

  stopBed() {
    if (!this.bedSource) return;
    const source = this.bedSource,
      fade = this.bedFade,
      now = this.ctx.currentTime;
    fade.gain.cancelScheduledValues(now);
    fade.gain.setTargetAtTime(0, now, 0.018);
    source.stop(now + 0.095);
    this.bedSource = null;
    this.bedFade = null;
    this.drumBus.gain.setTargetAtTime(0, now, 0.015);
  }

  async loadBed(file) {
    await this.unlock();
    const buffer = await this.ctx.decodeAudioData(await file.arrayBuffer());
    if (!buffer.length) throw new Error('Empty audio file');
    this.userBed = buffer;
    this.bedName = file.name;
    this.bedEnabled = true;
    this.setBedLevel(this.bedLevel);
    if (this.running) this.startBed();
  }

  resetBed() {
    this.userBed = null;
    this.bedName = 'ORIGINAL';
    if (this.running) this.startBed();
  }

  setVoiceVolume(voice, value) {
    this.voiceVolume[voice] = Math.max(0, Math.min(1, Number(value)));
    this.applyVoiceVolume(voice);
  }

  setMuted(voice, value) {
    this.muted[voice] = Boolean(value);
    this.applyVoiceVolume(voice);
  }

  applyVoiceVolume(voice) {
    if (this.ctx && this.voiceOutputs)
      this.voiceOutputs[voice].gain.setTargetAtTime(
        this.muted[voice] ? 0 : this.voiceVolume[voice],
        this.ctx.currentTime,
        0.025
      );
  }

  setPitch(voice, step, offset) {
    if (voice < 0 || voice > 1 || step < 0 || step >= 16) return;
    this.pitchPatterns[voice][step] = Math.max(-12, Math.min(12, Math.round(Number(offset))));
    this.pitchEdited[voice] = true;
  }

  randomize(voice, bar, amount = 0.5, rng = Math.random) {
    const scale = voice === 0 ? [-5, -2, 0, 1, 3, 6, 7] : [0, 1, 3, 6, 7, 10, 12];
    const steps = Array.from({ length: 8 }, (_, i) => i + bar * 8);
    for (let i = steps.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [steps[i], steps[j]] = [steps[j], steps[i]];
    }
    const count = Math.max(1, Math.min(8, Math.round(8 * amount)));
    for (const step of steps.slice(0, count)) {
      const choices = scale.filter((note) => note !== this.pitchPatterns[voice][step]);
      this.setPitch(voice, step, choices[Math.floor(rng() * choices.length)]);
    }
  }

  resetPitch(voice, bar) {
    const original = voice === 0 ? BASS_PITCH_PATTERN : LEAD_PITCH_PATTERN;
    for (let i = bar * 8; i < bar * 8 + 8; i++) this.pitchPatterns[voice][i] = original[i];
    this.pitchEdited[voice] = this.pitchPatterns[voice].some((value, i) => value !== original[i]);
  }

  vary() {
    this.patternIndex = (this.patternIndex + 1) % RHYTHM_PRESETS.length;
    this.pattern = RHYTHM_PRESETS[this.patternIndex].map((row) => row.map(Boolean));
  }

  async play(voice, index) {
    this.notes[voice] = index;
    await this.unlock();
    this.trigger(voice, index, this.ctx.currentTime + 0.008, 1, false);
  }

  async hold(voice, index) {
    this.notes[voice] = index;
    await this.unlock();
    return this.trigger(voice, index, this.ctx.currentTime + 0.008, 0.88, false, true);
  }

  release(note) {
    if (!note || note.released || !this.scheduled.has(note)) return;
    note.released = true;
    const time = this.ctx.currentTime;
    note.envelope.gain.cancelAndHoldAtTime(time);
    note.envelope.gain.setTargetAtTime(0.0001, time, note.releaseTime);
    for (const oscillator of note.oscillators)
      oscillator.stop(Math.max(time + note.releaseTime * 7, note.time + 0.012));
  }

  nextWave(voice) {
    this.wave[voice] = (this.wave[voice] + 1) % WAVEFORM_COUNT;
  }

  readScope() {
    if (!this.scopes || this.ctx.state !== 'running') return null;
    this.scopes.forEach((scope, voice) => scope.getFloatTimeDomainData(this.scopeData[voice]));
    return this.scopeData;
  }

  // Sustained, deliberately non-percussive low voice: a clean fundamental
  // and bowed upper harmonics whose tension evolves independently per bar.
  triggerBass(index, time, velocity, fromSequence, held) {
    const ac = this.ctx;
    const frequency = 440 * 2 ** ((VOICE_CONFIG[0].root + index + this.octave[0] * 12 - 69) / 12);
    const section = fromSequence ? Math.floor(this.count / 8) % 4 : this.patternIndex;
    const patch = this.wave[0];
    const length = [1.32, 1.48, 0.86, 1.72][section] * (patch === 1 ? 0.65 : patch === 2 ? 1.12 : 1);
    const attack = [0.24, 0.13, 0.095, 0.42][section];
    const envelope = ac.createGain(),
      body = ac.createBiquadFilter(),
      upper = ac.createGain();
    body.type = 'lowpass';
    body.Q.value = 0.53;
    const core = ac.createOscillator(),
      bow = ac.createOscillator(),
      higher = ac.createOscillator();
    core.type = 'sine';
    core.frequency.value = frequency;
    bow.type = patch === 1 ? 'triangle' : 'sine';
    bow.frequency.value = frequency * 2;
    bow.detune.value = -1.7;
    higher.type = 'sine';
    higher.frequency.value = frequency * (patch === 2 ? 5 : 3);
    higher.detune.value = 1.7;
    const third = ac.createGain();
    third.gain.value = [0.09, 0.13, 0.17, 0.07][section];
    core.connect(envelope);
    bow.connect(upper).connect(envelope);
    higher.connect(third).connect(envelope);
    envelope.connect(body).connect(this.channel[0]);
    const open = frequency * [4.1, 6, 8, 3.9][section];
    body.frequency.setValueAtTime(Math.max(190, open * 0.65), time);
    body.frequency.exponentialRampToValueAtTime(Math.max(270, open * 1.7), time + length * 0.4);
    body.frequency.exponentialRampToValueAtTime(Math.max(170, open), time + length);
    upper.gain.setValueAtTime(0.03, time);
    upper.gain.linearRampToValueAtTime([0.21, 0.33, 0.38, 0.19][section], time + length * 0.6);
    upper.gain.linearRampToValueAtTime(0.09, time + length);
    const peak = Math.max(0.002, velocity * 0.42);
    envelope.gain.setValueAtTime(0.0001, time);
    envelope.gain.linearRampToValueAtTime(peak, time + attack);
    envelope.gain.linearRampToValueAtTime(peak * 0.67, time + length * 0.68);
    if (!held) envelope.gain.exponentialRampToValueAtTime(0.0001, time + length);
    const oscillators = [core, bow, higher];
    const registration = { envelope, time, fromSequence, oscillators, releaseTime: 0.21 };
    this.scheduled.add(registration);
    core.onended = () => {
      this.scheduled.delete(registration);
      oscillators.forEach((o) => o.disconnect());
      [body, upper, third, envelope].forEach((n) => n.disconnect());
    };
    for (const oscillator of oscillators) {
      oscillator.start(time);
      if (!held) oscillator.stop(time + length + 0.03);
    }
    return registration;
  }

  trigger(voice, index, time, velocity, fromSequence, held = false) {
    if (voice === 0) return this.triggerBass(index, time, velocity, fromSequence, held);
    const ac = this.ctx;
    const patch = this.wave[voice];
    const frequency = 440 * 2 ** ((VOICE_CONFIG[voice].root + index + this.octave[voice] * 12 - 69) / 12);
    // Four phases of the same living material: pulse, metallic resonance,
    // a fractured digital attack, and a suspended spectral tail.
    const section = fromSequence ? Math.floor(this.count / 8) % 4 : this.patternIndex;
    const leadProfiles = [
      ['sine', 'triangle', 0.15, 0.04, 0.48, 0.032, 11, 3.8, 0.58, 2.37],
      ['triangle', 'sine', 0.19, 0.09, 0.57, 0.065, 13, 4, 0.33, 1.414],
      ['sine', 'triangle', 0.18, 0.03, 0.23, 0.009, 19, 5.2, 0.94, 2.71],
      ['triangle', 'sine', 0.13, 0.07, 0.97, 0.19, 9.5, 3.3, 0.32, 1.73]
    ];
    const profile = leadProfiles[section];
    const [mainWave, secondWave, secondLevel, fifthMix, duration, attackMs, cutOpen, cutClose, fm, fmRatio] =
      profile;
    const length = patch === 1 ? Math.min(duration, 0.28) : patch === 2 ? duration * 1.25 : duration;
    const fundamental = ac.createOscillator(),
      texture = ac.createOscillator();
    const textureLevel = ac.createGain(),
      envelope = ac.createGain(),
      colour = ac.createBiquadFilter();
    const oscillators = [fundamental, texture],
      auxiliaries = [textureLevel, colour];
    envelope.gain.value = 0.0001;
    colour.type = 'lowpass';
    colour.Q.value = [0.8, 1.22, 1.7, 0.75][section];
    fundamental.type = patch === 1 ? 'triangle' : patch === 2 ? 'sawtooth' : mainWave;
    fundamental.frequency.value = frequency;
    if (section === 1) {
      fundamental.frequency.setValueAtTime(frequency * 0.975, time);
      fundamental.frequency.exponentialRampToValueAtTime(frequency, time + 0.12);
    }
    texture.type = patch === 2 ? 'triangle' : secondWave;
    texture.frequency.value = frequency * 1.999;
    texture.detune.value = [-4, 11, 2, -8][section];
    textureLevel.gain.value = secondLevel;
    if (fifthMix > 0) {
      const partial = ac.createOscillator(),
        g = ac.createGain();
      partial.type = 'sine';
      partial.frequency.value = frequency * 1.5;
      partial.detune.value = 3;
      g.gain.value = fifthMix;
      partial.connect(g).connect(envelope);
      oscillators.push(partial);
      auxiliaries.push(g);
    }
    if (fm > 0) {
      const mod = ac.createOscillator(),
        depth = ac.createGain();
      mod.type = 'sine';
      mod.frequency.value = frequency * fmRatio;
      depth.gain.setValueAtTime(frequency * fm, time);
      depth.gain.exponentialRampToValueAtTime(
        Math.max(0.001, frequency * fm * 0.12),
        time + Math.min(0.24, length * 0.45)
      );
      mod.connect(depth).connect(fundamental.frequency);
      oscillators.push(mod);
      auxiliaries.push(depth);
      const vibrato = ac.createOscillator(),
        v = ac.createGain();
      vibrato.frequency.value = [3.7, 2.3, 7.1, 0.94][section];
      v.gain.value = [4.1, 10.2, 2.3, 15.0][section];
      vibrato.connect(v).connect(texture.detune);
      oscillators.push(vibrato);
      auxiliaries.push(v);
    }
    colour.frequency.setValueAtTime(Math.min(6200, Math.max(300, frequency * cutOpen)), time);
    colour.frequency.exponentialRampToValueAtTime(
      Math.min(5000, Math.max(180, frequency * cutClose)),
      time + Math.min(length * 0.82, 0.7)
    );
    if (patch === 0) {
      const motion = ac.createOscillator(),
        brightness = ac.createGain();
      motion.type = 'sine';
      motion.frequency.value = [0.9, 1.65, 4.8, 0.57][section];
      brightness.gain.value = frequency * [0.35, 0.72, 0.45, 0.5][section];
      motion.connect(brightness).connect(colour.frequency);
      oscillators.push(motion);
      auxiliaries.push(brightness);
    }
    // A compact modal resonator adds a physical, object-like ring to the lead.
    // Inharmonic partials have independent short envelopes, not overdrive.
    if (section === 0 || section === 2) {
      const modeRatios = section === 0 ? [2.41, 4.06] : [2.73, 4.47];
      for (let k = 0; k < modeRatios.length; k++) {
        const mode = ac.createOscillator(),
          modeGain = ac.createGain();
        mode.type = 'sine';
        mode.frequency.value = frequency * modeRatios[k];
        modeGain.gain.setValueAtTime(0.001, time);
        modeGain.gain.exponentialRampToValueAtTime(k === 0 ? 0.3 : 0.12, time + 0.013);
        modeGain.gain.exponentialRampToValueAtTime(0.001, time + Math.min(length, 0.14 + k * 0.04));
        mode.connect(modeGain).connect(envelope);
        oscillators.push(mode);
        auxiliaries.push(modeGain);
      }
    }
    fundamental.connect(envelope);
    texture.connect(textureLevel).connect(envelope);
    const position = ac.createStereoPanner();
    position.pan.value = fromSequence ? [0.18, -0.22, 0.26, -0.1][this.count % 4] : 0.0;
    envelope.connect(colour).connect(position).connect(this.channel[voice]);
    auxiliaries.push(position);
    const peak = 0.23 * Math.max(0.018, velocity);
    const attack = Math.min(attackMs * (section === 2 ? 0.52 : 1), length * 0.3);
    envelope.gain.setValueAtTime(0.0001, time);
    envelope.gain.exponentialRampToValueAtTime(peak, time + attack);
    envelope.gain.exponentialRampToValueAtTime(
      Math.max(0.0002, peak * (held ? 0.44 : 0.62)),
      time + length * 0.43
    );
    if (!held) envelope.gain.exponentialRampToValueAtTime(0.0001, time + length);
    const registration = { envelope, time, fromSequence, oscillators, releaseTime: 0.1 };
    this.scheduled.add(registration);
    fundamental.onended = () => {
      this.scheduled.delete(registration);
      oscillators.forEach((o) => o.disconnect());
      auxiliaries.forEach((n) => n.disconnect());
      envelope.disconnect();
    };
    for (const oscillator of oscillators) {
      oscillator.start(time);
      if (!held) oscillator.stop(time + length + 0.028);
    }
    return registration;
  }

  // Organic micro-grains are shaped by changing resonant filters and panning.
  // They evoke contact, bark and metal rather than a static noise beat.
  grain(time, centre, pan, rate, level) {
    const ac = this.ctx;
    const source = ac.createBufferSource(),
      resonance = ac.createBiquadFilter();
    const gain = ac.createGain(),
      stereo = ac.createStereoPanner();
    source.buffer = this.grainBuffer;
    source.playbackRate.value = rate;
    resonance.type = 'bandpass';
    resonance.Q.value = 2.8;
    resonance.frequency.setValueAtTime(centre, time);
    resonance.frequency.exponentialRampToValueAtTime(centre * 0.58, time + 0.14 / rate);
    stereo.pan.value = pan;
    gain.gain.value = level;
    source.connect(resonance).connect(gain).connect(stereo).connect(this.textureBus);
    source.onended = () => {
      source.disconnect();
      resonance.disconnect();
      gain.disconnect();
      stereo.disconnect();
    };
    source.start(time);
  }

  /**
   * Auxiliary generative texture on channel 3. Notes are sparse so that
   * the two editable synth voices remain the focus.
   */
  playTexture(step, bar, time) {
    const ac = this.ctx,
      phase = bar % 4,
      beat = 60 / this.bpm;
    // Inharmonic metal resonators: individual partials decay differently.
    // The sound is a physical contact, not a pitched synth note.
    const impact = (level, pan, stretch) => {
      const envelope = ac.createGain(),
        stereo = ac.createStereoPanner();
      stereo.pan.value = pan;
      envelope.gain.setValueAtTime(0.0001, time);
      envelope.gain.exponentialRampToValueAtTime(level, time + 0.009);
      envelope.gain.exponentialRampToValueAtTime(0.0001, time + stretch);
      envelope.connect(stereo).connect(this.textureBus);
      const frequencies = [281, 637, 1079, 1833, 2927];
      for (let k = 0; k < frequencies.length; k++) {
        const o = ac.createOscillator(),
          g = ac.createGain();
        o.type = 'sine';
        o.frequency.value = frequencies[k];
        g.gain.setValueAtTime(0.23 / (1 + k * 0.62), time);
        g.gain.exponentialRampToValueAtTime(0.0001, time + stretch / (1 + k * 0.3));
        o.connect(g).connect(envelope);
        o.onended = () => {
          o.disconnect();
          g.disconnect();
          if (k === 0) {
            envelope.disconnect();
            stereo.disconnect();
          }
        };
        o.start(time);
        o.stop(time + stretch + 0.03 + (k === 0 ? 0.01 : 0));
      }
    };
    if (phase === 0 && step === 0) this.grain(time, 790, -0.72, 0.67, 0.46);
    if (phase === 0 && step === 6) impact(0.34, 0.5, 0.86);
    if (phase === 1 && [1, 7].includes(step))
      this.grain(time, 980 + step * 130, step === 1 ? -0.7 : 0.7, 0.93, 0.44);
    if (phase === 1 && step === 4) impact(0.48, -0.35, 0.69);
    if (phase === 2 && [3, 6].includes(step)) {
      this.grain(time, 2180, 0.72, 1.75, 0.38);
      this.grain(time + beat * 0.24, 1460, -0.65, 1.35, 0.32);
      impact(0.38, step === 3 ? -0.55 : 0.55, 0.55);
    }
    if (phase === 3 && step === 2) this.grain(time, 480, -0.68, 0.52, 0.47);
    if (phase === 3 && step === 6) impact(0.44, 0.55, 1.38);
  }

  /** Clocked backing groove. The same BED and MIX controls govern drums and pad. */
  playGroove(step, count, time) {
    if (!this.bedEnabled || this.userBed) return;
    const ac = this.ctx,
      bar = Math.floor(count / 8);
    const hit = (name, level, pan = 0, offset = 0) => {
      const source = ac.createBufferSource(),
        gain = ac.createGain(),
        stereo = ac.createStereoPanner();
      source.buffer = this.drumKit[name];
      gain.gain.value = level;
      stereo.pan.value = pan;
      source.connect(gain).connect(stereo).connect(this.drumBus);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
        stereo.disconnect();
      };
      source.start(time + offset);
    };
    const phase = bar % 4,
      half = 15 / this.bpm;
    this.playTexture(step, bar, time);
    if (count < 2) return;
    if (phase === 3 && step < 3) return;
    const kicks = [[4], [0, 6], [0, 3, 7], [5]][phase];
    const snares = [[7], [3], [2, 6], []][phase];
    const hats = [[2], [1, 5], [1, 4, 5, 7], [7]][phase];
    const ticks = [[6], [7], [2, 7], []][phase];
    if (kicks.includes(step)) hit('kick', step === 0 ? 0.86 : 0.68);
    if (snares.includes(step)) hit('snare', 0.75, phase === 2 ? 0.16 : -0.12);
    if (hats.includes(step)) hit('hat', phase === 2 ? 0.66 : 0.34, step % 2 ? 0.63 : -0.53);
    if (ticks.includes(step)) hit('tick', 0.52, step % 2 ? 0.57 : -0.57, half);
    if (phase === 2 && step === 7) hit('snare', 0.32, -0.48, half);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.count = 0;
    this.nextTime = this.ctx.currentTime + 0.045;
    this.startBed(this.nextTime);
    this.pump();
    this.timer = setInterval(() => this.pump(), 24);
  }

  stop() {
    if (!this.running) return;
    clearInterval(this.timer);
    this.running = false;
    this.stopBed();
    this.frames.length = 0;
    const now = this.ctx.currentTime;
    for (const note of this.scheduled) {
      if (!note.fromSequence) continue;
      if (note.time > now) {
        note.envelope.gain.cancelScheduledValues(now);
        note.envelope.gain.setValueAtTime(0.0001, now);
      } else {
        note.envelope.gain.cancelAndHoldAtTime(now);
        note.envelope.gain.setTargetAtTime(0.0001, now, 0.025);
      }
    }
    this.onFrame(null);
  }

  pump(now = this.ctx.currentTime) {
    if (this.nextTime < now - 0.15) this.nextTime = now + 0.025;
    while (this.nextTime < now + 0.09) {
      const step = this.count % 8;
      const cycle = this.count % 64;
      const phaseIndex = Math.floor(cycle / 16);
      const phase = AUTO_PHASES[phaseIndex];
      const nextPhase = AUTO_PHASES[(phaseIndex + 1) % AUTO_PHASES.length];
      const t = (cycle % 16) / 16;
      const easing = t * t * (3 - 2 * t);
      const fired = [];
      const arrangement = Math.floor(this.count / 8) % 4;
      const breakdown = arrangement === 3;
      this.playGroove(step, this.count, this.nextTime);
      for (let voice = 0; voice < 2; voice++) {
        if (this.muted[voice] || !this.pattern[voice][step]) continue;
        if (voice === 0 && (this.count < 2 || (breakdown && step < 5))) continue;
        if (voice === 1 && this.count >= 8 && arrangement === 0 && step % 2 === 1) continue;
        if (this.auto && Math.floor(this.count / 8 + step) % phase.stride[voice] !== 0) continue;
        const offset = this.pitchPatterns[voice][cycle % 16];
        const pitch = this.notes[voice] + offset;
        const index =
          this.auto && !this.pitchEdited[voice] ? phase.notes[voice][Math.floor(cycle / 4) % 4] : pitch;
        const from = voice === 0 ? phase.low : phase.high;
        const to = voice === 0 ? nextPhase.low : nextPhase.high;
        const level = this.auto ? from + (to - from) * easing : step % 2 ? 0.7 : voice === 0 ? 0.94 : 0.89;
        const shape = voice === 0 ? [0.83, 0.96, 1.12, 0.78] : [0.78, 0.93, 1.1, 0.86];
        this.trigger(voice, index, this.nextTime, level * shape[arrangement], true);
        fired.push([voice, index >= 0 && index <= 12 ? index : ((index % 12) + 12) % 12]);
      }
      this.frames.push({
        time: this.nextTime,
        step,
        fired,
        stage: this.auto ? phase.title : '',
        bar: Math.floor(cycle / 8) % 2
      });
      this.count++;
      this.nextTime += 30 / this.bpm;
    }
  }

  updateVisuals() {
    if (!this.running) return;
    const now = this.ctx.currentTime;
    while (this.frames[0]?.time <= now) this.onFrame(this.frames.shift());
  }
}
