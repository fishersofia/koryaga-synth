import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';

// The runtime is a browser ES module; the data URL also works on older Node
// versions without a package.json or any third-party test dependency.
const source = await readFile(new URL('../dist/audio.js', import.meta.url), 'utf8');
const { Synth } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));

class Param {
  constructor() {
    this.value = 0;
    this.events = [];
  }
  setValueAtTime(value, time) {
    this.value = value;
    this.events.push(['set', value, time]);
  }
  linearRampToValueAtTime(value, time) {
    this.value = value;
    this.events.push(['linear', value, time]);
  }
  exponentialRampToValueAtTime(value, time) {
    this.value = value;
    this.events.push(['exponential', value, time]);
  }
  setTargetAtTime(value, time, duration) {
    this.value = value;
    this.events.push(['target', value, time, duration]);
  }
  cancelScheduledValues() {}
  cancelAndHoldAtTime() {}
}

class AudioNode {
  constructor(type) {
    this.type = type;
    this.outputs = [];
    for (const k of [
      'gain',
      'frequency',
      'detune',
      'pan',
      'threshold',
      'knee',
      'ratio',
      'delayTime',
      'Q',
      'playbackRate'
    ])
      this[k] = new Param();
  }
  connect(node) {
    this.outputs.push(node);
    return node;
  }
  disconnect() {
    this.outputs.length = 0;
  }
  setPeriodicWave(wave) {
    this.wave = wave;
  }
  start(time) {
    this.started = time;
  }
  stop(time) {
    this.stopped = time;
  }
  getFloatTimeDomainData(array) {
    array.fill(0);
  }
}

class AudioContext {
  constructor() {
    this.sampleRate = 8000;
    this.currentTime = 0;
    this.state = 'running';
    this.nodes = [];
    this.destination = this.node('destination');
  }
  node(type) {
    const result = new AudioNode(type);
    this.nodes.push(result);
    return result;
  }
  createGain() {
    return this.node('gain');
  }
  createDynamicsCompressor() {
    return this.node('compressor');
  }
  createAnalyser() {
    return this.node('analyser');
  }
  createBiquadFilter() {
    return this.node('filter');
  }
  createStereoPanner() {
    return this.node('panner');
  }
  createWaveShaper() {
    return this.node('waveshaper');
  }
  createDelay() {
    return this.node('delay');
  }
  createConvolver() {
    return this.node('convolver');
  }
  createOscillator() {
    return this.node('oscillator');
  }
  createBufferSource() {
    return this.node('buffer-source');
  }
  createPeriodicWave(real, imag) {
    return { real, imag };
  }
  createBuffer(channels, length, sampleRate) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { numberOfChannels: channels, length, sampleRate, getChannelData: (ch) => data[ch] };
  }
  async decodeAudioData(data) {
    assert.ok(data.byteLength);
    return this.createBuffer(2, 8000, 8000);
  }
  async resume() {
    this.state = 'running';
  }
}
globalThis.window = { AudioContext };
const create = async () => {
  const synth = new Synth(() => {});
  await synth.unlock();
  return synth;
};

test('three independent post-processing scopes and stereo panorama', async () => {
  const synth = await create();
  assert.equal(synth.scopes.length, 3);
  assert.equal(synth.voiceOutputs[0].outputs[0], synth.scopes[0]);
  assert.equal(synth.voiceOutputs[1].outputs[0], synth.scopes[1]);
  assert.equal(synth.bedGain.outputs[0], synth.scopes[2]);
  assert.ok(synth.scopes.every((scope) => scope.outputs[0] === synth.output));
  const pans = synth.ctx.nodes.filter((node) => node.pan.value !== 0).map((node) => node.pan.value);
  assert.ok(pans.some((value) => value < 0));
  assert.ok(pans.some((value) => value > 0));
  assert.equal(synth.readScope().length, 3);
  synth.setVoiceVolume(0, 0.32);
  synth.setMuted(0, true);
  assert.equal(synth.voiceOutputs[0].gain.value, 0);
  assert.equal(synth.voiceOutputs[1].gain.value, 0.78);
  synth.setMuted(0, false);
  assert.equal(synth.voiceOutputs[0].gain.value, 0.32);
});

test('quiet original stereo pad is finite and loops without an audible discontinuity', async () => {
  const synth = await create();
  assert.equal(synth.originalBed.numberOfChannels, 2);
  for (let channel = 0; channel < 2; channel++) {
    const data = synth.originalBed.getChannelData(channel);
    let sum = 0,
      peak = 0;
    for (const x of data) {
      assert.ok(Number.isFinite(x));
      peak = Math.max(peak, Math.abs(x));
      sum += x * x;
    }
    assert.ok(peak < 0.16);
    assert.ok(Math.sqrt(sum / data.length) * synth.bedLevel < 0.03);
    assert.ok(Math.abs(data[0] - data.at(-1)) < 0.018);
  }
  assert.notDeepEqual(
    synth.originalBed.getChannelData(0).slice(0, 50),
    synth.originalBed.getChannelData(1).slice(0, 50)
  );
});

test('transport, tempo, bed level, upload and original-source reset', async () => {
  const synth = await create();
  synth.start();
  try {
    assert.equal(synth.bedSource.started, 0.045);
    assert.equal(synth.bedSource.buffer, synth.originalBed);
    synth.setTempo(115);
    assert.equal(synth.bedSource.playbackRate.value, 1);
    assert.equal(synth.echo.delayTime.value, 30 / 115);
    synth.setBedLevel(0.19);
    synth.toggleBed();
    assert.equal(synth.bedGain.gain.value, 0);
    synth.toggleBed();
    assert.equal(synth.bedGain.gain.value, 0.19);
    const original = synth.bedSource;
    await synth.loadBed({ name: 'test.wav', arrayBuffer: async () => new ArrayBuffer(16) });
    assert.ok(original.stopped !== undefined);
    assert.equal(synth.bedName, 'test.wav');
    assert.equal(synth.bedSource.buffer, synth.userBed);
    synth.resetBed();
    assert.equal(synth.bedSource.buffer, synth.originalBed);
  } finally {
    synth.stop();
  }
  assert.equal(synth.bedSource, null);
  assert.equal(synth.running, false);
});

test('live step pitch, independent two-bar randomization, rhythm switching and wave selection', async () => {
  const synth = await create();
  const original = synth.pitchPatterns.map((row) => [...row]);
  const rhythm = synth.pattern.map((row) => [...row]);
  synth.randomize(0, 1, 0.5, () => 0.41);
  assert.equal(synth.pitchPatterns[0].slice(8).filter((value, i) => value !== original[0][i + 8]).length, 4);
  assert.deepEqual(synth.pitchPatterns[0].slice(0, 8), original[0].slice(0, 8));
  assert.deepEqual(synth.pitchPatterns[1], original[1]);
  assert.deepEqual(synth.pattern, rhythm);
  synth.resetPitch(0, 1);
  assert.deepEqual(synth.pitchPatterns[0], original[0]);
  synth.setPitch(1, 0, 10);
  assert.equal(synth.pitchPatterns[1][0], 10);
  const oldWave = synth.wave[1];
  synth.nextWave(1);
  assert.equal(synth.wave[1], (oldWave + 1) % 3);
  assert.equal(synth.wave[0], 0);
  synth.vary();
  assert.notDeepEqual(synth.pattern, rhythm);
  synth.start();
  try {
    synth.ctx.currentTime = 0.2;
    synth.updateVisuals();
    synth.setPitch(1, 1, -7);
    synth.auto = true;
    synth.pump();
    assert.ok(synth.running);
    assert.equal(synth.pitchPatterns[1][1], -7);
  } finally {
    synth.stop();
  }
});

test('effects and keyboard sustain change the actual audio graph', async () => {
  const synth = await create();
  synth.setEffect('filter', 0.7);
  assert.equal(synth.lowpass.frequency.value, 115 * 42 ** 0.7);
  synth.setEffect('delay', 0.25);
  assert.equal(synth.wet.gain.value, 0.175);
  synth.setEffect('dirt', 0.6);
  assert.equal(synth.dirtGain.gain.value, 1 + 0.6 * 2.7);
  const note = await synth.hold(1, 7);
  assert.ok(note.oscillators.every((oscillator) => oscillator.started !== undefined));
  synth.ctx.currentTime = 0.4;
  synth.release(note);
  assert.ok(note.oscillators.every((oscillator) => oscillator.stopped > 0.4));
});

test('original kit follows the transport, is independent, and is bypassed by file import', async () => {
  const synth = await create();
  const sources = () => synth.ctx.nodes.filter((n) => n.type === 'buffer-source').length;
  assert.ok(synth.drumKit.kick.length > 1000);
  assert.ok(synth.drumKit.hat.length > 100);
  const base = sources();
  synth.playGroove(0, 8, 0.1);
  assert.equal(sources(), base + 1);
  synth.bedEnabled = false;
  const off = sources();
  synth.playGroove(2, 2, 0.4);
  assert.equal(sources(), off);
  synth.bedEnabled = true;
  await synth.loadBed({ name: 'import.wav', arrayBuffer: async () => new ArrayBuffer(16) });
  const external = sources();
  synth.playGroove(1, 1, 0.2);
  assert.equal(sources(), external);
  synth.resetBed();
  synth.start();
  try {
    assert.equal(synth.drumBus.gain.value, 1);
  } finally {
    synth.stop();
  }
  assert.equal(synth.drumBus.gain.value, 0);
});
