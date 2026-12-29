import { Synth, BASS_KEY_BINDINGS, LEAD_KEY_BINDINGS, NOTE_NAMES, VOICE_CONFIG } from './audio.js?v=1.0.0';
import { makeStage } from './scene.js?v=1.0.0';

const byId = (id) => document.getElementById(id);
const lab = byId('lab');
const video = byId('room');
const cameraButton = byId('camera');
const sceneHelp = byId('scene-help');
const accessible = byId('accessible-controls');
const mobile =
  matchMedia('(pointer: coarse)').matches &&
  (navigator.maxTouchPoints > 0 || /Android|iPhone|iPad/i.test(navigator.userAgent));
const stepButtons = [[], []];
const heldKeys = new Map();
const blackKeyNotes = new Set([1, 3, 6, 8, 10]);
let stage = null,
  voice = 0,
  lastStep = -1,
  currentBar = -1,
  editBar = 0,
  transportRevision = 0;
const randomStrength = [0.5, 0.5];
const audioFile = document.createElement('input');
audioFile.type = 'file';
audioFile.accept = 'audio/*,.mp3,.wav,.m4a,.flac,.ogg';
audioFile.hidden = true;
document.body.append(audioFile);
audioFile.addEventListener('change', async () => {
  const file = audioFile.files?.[0];
  audioFile.value = '';
  if (!file) return;
  try {
    await synth.loadBed(file);
    syncControls();
  } catch {
    showStatus('Не удалось открыть аудио. Попробуй WAV или MP3.');
  }
});
let xrSupported = false,
  activeSession = null,
  stream = null,
  roomMode = 'preview',
  cameraBusy = false,
  cameraRevision = 0;

function showStatus(text) {
  const status = byId('status');
  if (status.textContent !== text) status.textContent = text;
}

const synth = new Synth((frame) => {
  lastStep = frame?.step ?? -1;
  currentBar = frame?.bar ?? -1;
  if (frame) frame.fired.forEach(([channel, note]) => stage?.flash(note, channel));
  stage?.pattern(synth.pattern, lastStep);
  updateStatus(frame?.stage);
  stage?.playingBar(currentBar);
});

function updateStatus(phase) {
  const shift = synth.octave[voice];
  const mode = synth.running ? (phase || 'Играет') + ' · ' : '';
  showStatus(
    mode +
      VOICE_CONFIG[voice].title +
      (shift ? ' · ' + (shift > 0 ? '+' : '') + shift + ' октава' : '') +
      ' · ' +
      synth.bpm +
      ' BPM'
  );
}

function syncControls() {
  stage?.controls({
    voice,
    auto: synth.auto,
    muted: synth.muted,
    running: synth.running,
    waves: synth.wave,
    bedEnabled: synth.bedEnabled,
    bedImported: !!synth.userBed,
    bedLevel: synth.bedLevel
  });
  stage?.pattern(synth.pattern, lastStep);
  stepButtons.forEach((row, v) =>
    row.forEach((button, k) => button.setAttribute('aria-pressed', String(synth.pattern[v][k])))
  );
  stage?.editState({
    bar: editBar,
    pitches: synth.pitchPatterns.map((row) => row.slice(editBar * 8, editBar * 8 + 8)),
    volume: synth.voiceVolume,
    random: randomStrength
  });
  updateAccessibleValues();
  updateStatus();
}

function playNote(note, bank) {
  const channel = bank === 1 ? 1 : voice;
  stage?.flash(note, bank);
  synth.play(channel, note).catch(() => showStatus('Звук недоступен'));
}

async function toggleTransport() {
  const token = ++transportRevision;
  if (synth.running) {
    synth.stop();
    syncControls();
    return;
  }
  try {
    await synth.unlock();
    if (token !== transportRevision) return;
    synth.start();
    syncControls();
  } catch {
    showStatus('Звук недоступен');
  }
}

function updateEffect(id, requested) {
  if (id === 'tempo') {
    const next =
      requested === undefined
        ? synth.bpm >= 140
          ? 60
          : Math.min(140, synth.bpm + 6)
        : Math.round(60 + 80 * Math.max(0, Math.min(1, requested)));
    synth.setTempo(next);
    stage?.effect(id, (next - 60) / 80);
    return;
  }
  const value = synth.effects[id];
  const next =
    requested === undefined
      ? value >= 0.92
        ? 0.08
        : Math.min(1, value + 0.16)
      : Math.max(0, Math.min(1, requested));
  synth.setEffect(id, next);
  stage?.effect(id, next);
}

function onAction(action) {
  switch (action.kind) {
    case 'note':
      playNote(action.note, action.bank);
      return;
    case 'transport':
      toggleTransport();
      return;
    case 'step': {
      const row = synth.pattern[action.voice];
      row[action.step] = !row[action.step];
      break;
    }
    case 'wave':
      synth.nextWave(action.voice);
      break;
    case 'bed':
      synth.toggleBed();
      break;
    case 'bedFile':
      if (synth.userBed) {
        synth.resetBed();
        break;
      }
      audioFile.click();
      return;
    case 'bedLevel':
      synth.setBedLevel(action.value ?? (synth.bedLevel >= 0.95 ? 0 : Math.min(1, synth.bedLevel + 0.1)));
      break;
    case 'volume':
      synth.setVoiceVolume(
        action.voice,
        action.value ??
          (synth.voiceVolume[action.voice] >= 0.95 ? 0 : Math.min(1, synth.voiceVolume[action.voice] + 0.1))
      );
      break;
    case 'pitch':
      synth.setPitch(action.voice, editBar * 8 + action.step, action.value);
      break;
    case 'bar':
      editBar = 1 - editBar;
      break;
    case 'random':
      if (action.reset) synth.resetPitch(action.voice, editBar);
      else if (action.value !== undefined)
        randomStrength[action.voice] = action.value < 0.375 ? 0.25 : action.value < 0.75 ? 0.5 : 1;
      else synth.randomize(action.voice, editBar, randomStrength[action.voice]);
      break;
    case 'bass':
      voice = 0;
      break;
    case 'lead':
      voice = 1;
      break;
    case 'auto':
      synth.auto = !synth.auto;
      break;
    case 'vary':
      synth.vary();
      break;
    case 'octaveDown':
      synth.octave[voice] = Math.max(-1, synth.octave[voice] - 1);
      break;
    case 'octaveUp':
      synth.octave[voice] = Math.min(1, synth.octave[voice] + 1);
      break;
    case 'muteBass':
      synth.setMuted(0, !synth.muted[0]);
      break;
    case 'muteLead':
      synth.setMuted(1, !synth.muted[1]);
      break;
    case 'effect':
      updateEffect(action.effect, action.value);
      break;
  }
  syncControls();
}

const effectNames = { filter: 'Фильтр', delay: 'Эхо', dirt: 'Сатурация', tempo: 'Темп' };
const actionNames = {
  transport: 'Пуск / стоп',
  bass: 'Бас',
  lead: 'Мелодия',
  auto: 'Автосет',
  vary: 'Сменить бит',
  bed: 'Подложка · вкл/выкл',
  bedFile: 'Подложка · выбрать аудиофайл / вернуться к оригиналу',
  bedLevel: 'Подложка · громкость',
  octaveDown: 'Октава ниже',
  octaveUp: 'Октава выше',
  muteBass: 'Отключить или включить бас',
  muteLead: 'Отключить или включить мелодию'
};
function labelFor(action) {
  if (action.kind === 'note')
    return (
      (action.bank === 1 ? 'Мелодия · ' : '') +
      NOTE_NAMES[action.note] +
      ' · ' +
      (action.bank === 1 ? LEAD_KEY_BINDINGS : BASS_KEY_BINDINGS)[action.note]
    );
  if (action.kind === 'step') return VOICE_CONFIG[action.voice].title + ' · шаг ' + (action.step + 1);
  if (action.kind === 'effect') return effectNames[action.effect];
  if (action.kind === 'wave') return 'Форма волны · ' + VOICE_CONFIG[action.voice].title;
  if (action.kind === 'volume') return VOICE_CONFIG[action.voice].title + ' · громкость';
  if (action.kind === 'random') return VOICE_CONFIG[action.voice].title + ' · рандом';
  if (action.kind === 'bar') return 'Редактируемый такт';
  return actionNames[action.kind];
}

const semanticVolumes = [],
  semanticPitches = [[], []],
  semanticRandom = [];
let semanticBar;
function updateAccessibleValues() {
  semanticVolumes.forEach((element, v) => {
    element.value = String(Math.round(synth.voiceVolume[v] * 100));
  });
  semanticPitches.forEach((row, v) =>
    row.forEach((element, i) => {
      element.value = String(synth.pitchPatterns[v][editBar * 8 + i]);
    })
  );
  semanticRandom.forEach((element, v) => {
    element.value = String(randomStrength[v] * 100);
  });
  if (semanticBar) semanticBar.textContent = 'Такт ' + (editBar ? 'B' : 'A');
}
function hoverControl(action) {
  const tip = byId('control-tip');
  if (!action) {
    tip.hidden = true;
    return;
  }
  let label = labelFor(action);
  if (action.kind === 'effect') {
    const value =
      action.effect === 'tempo' ? synth.bpm + ' BPM' : Math.round(synth.effects[action.effect] * 100) + '%';
    label += ' · ' + value;
  } else if (action.kind === 'volume')
    label += ' · ' + Math.round(synth.voiceVolume[action.voice] * 100) + '%';
  else if (action.kind === 'bedLevel') label += ' · ' + Math.round(synth.bedLevel * 100) + '%';
  else if (action.kind === 'bedFile' && synth.userBed)
    label = 'Подложка · ' + synth.bedName + ' · нажми для возврата к оригиналу';
  else if (action.kind === 'step') {
    const value = synth.pitchPatterns[action.voice][editBar * 8 + action.step];
    label +=
      ' · ' +
      (value > 0 ? '+' : '') +
      value +
      ' st · ' +
      (synth.pattern[action.voice][action.step] ? 'ON' : 'OFF');
  } else if (action.kind === 'random') label += ' · ' + Math.round(randomStrength[action.voice] * 100) + '%';
  else if (action.kind === 'bar') label += ' ' + (editBar ? 'B' : 'A');
  tip.textContent = label ?? '';
  tip.hidden = !label;
}

function semanticButton(action, label = labelFor(action)) {
  const el = document.createElement('button');
  el.type = 'button';
  el.setAttribute('aria-label', label);
  el.textContent = action.kind === 'note' ? NOTE_NAMES[action.note] : label;
  if (action.kind === 'note') el.dataset.key = blackKeyNotes.has(action.note) ? 'black' : 'silver';
  el.addEventListener('click', () => onAction(action));
  accessible.append(el);
  return el;
}
BASS_KEY_BINDINGS.forEach((key, note) => semanticButton({ kind: 'note', note, bank: 0 }));
LEAD_KEY_BINDINGS.forEach((key, note) => semanticButton({ kind: 'note', note, bank: 1 }));
const codeFor = (key) => (key === ',' ? 'Comma' : /^\d$/.test(key) ? 'Digit' + key : 'Key' + key);
const noteBindings = new Map(
  [BASS_KEY_BINDINGS, LEAD_KEY_BINDINGS].flatMap((row, bank) =>
    row.map((key, note) => [codeFor(key), { note, bank }])
  )
);
Object.keys(actionNames).forEach((kind) => semanticButton({ kind }));
Object.keys(effectNames).forEach((effect) => semanticButton({ kind: 'effect', effect }));
for (let v = 0; v < 2; v++) semanticButton({ kind: 'wave', voice: v });
VOICE_CONFIG.forEach((channel, voiceIndex) =>
  channel.rhythm.forEach((_, step) => {
    stepButtons[voiceIndex].push(semanticButton({ kind: 'step', voice: voiceIndex, step }));
  })
);
semanticBar = semanticButton({ kind: 'bar' });
for (let v = 0; v < 2; v++) {
  const volume = document.createElement('input');
  volume.type = 'range';
  volume.min = 0;
  volume.max = 100;
  volume.step = 1;
  volume.setAttribute('aria-label', VOICE_CONFIG[v].title + ' · громкость');
  volume.addEventListener('input', () =>
    onAction({ kind: 'volume', voice: v, value: Number(volume.value) / 100 })
  );
  accessible.append(volume);
  semanticVolumes.push(volume);
  semanticButton({ kind: 'random', voice: v });
  semanticButton({ kind: 'random', voice: v, reset: true }, VOICE_CONFIG[v].title + ' · сброс нот');
  const strength = document.createElement('select');
  strength.setAttribute('aria-label', VOICE_CONFIG[v].title + ' · интенсивность рандома');
  [25, 50, 100].forEach((value) => {
    const option = document.createElement('option');
    option.value = String(value);
    option.textContent = value + '%';
    strength.append(option);
  });
  strength.addEventListener('change', () =>
    onAction({ kind: 'random', voice: v, value: Number(strength.value) / 100 })
  );
  accessible.append(strength);
  semanticRandom.push(strength);
  for (let i = 0; i < 8; i++) {
    const pitch = document.createElement('select');
    pitch.setAttribute('aria-label', VOICE_CONFIG[v].title + ' · интервал шага ' + (i + 1));
    for (let n = -12; n <= 12; n++) {
      const option = document.createElement('option');
      option.value = String(n);
      option.textContent = (n > 0 ? '+' : '') + n;
      pitch.append(option);
    }
    pitch.addEventListener('change', () =>
      onAction({ kind: 'pitch', voice: v, step: i, value: Number(pitch.value) })
    );
    accessible.append(pitch);
    semanticPitches[v].push(pitch);
  }
}
updateAccessibleValues();

window.addEventListener('keydown', (event) => {
  if (
    event.repeat ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    event.target.matches('input, textarea, select, [contenteditable=true]')
  )
    return;
  if (event.code === 'KeyL') {
    event.preventDefault();
    onAction({ kind: 'bed' });
    return;
  }
  if (event.code === 'Space' && !event.target.matches('button')) {
    event.preventDefault();
    toggleTransport();
    return;
  }
  const binding = noteBindings.get(event.code);
  if (!binding) return;
  const { note, bank } = binding;
  event.preventDefault();
  const pending = synth.hold(bank === 1 ? 1 : voice, note).catch(() => {
    showStatus('Звук недоступен');
    return null;
  });
  stage?.flash(note, bank);
  heldKeys.set(event.code, pending);
});

function releaseKey(code) {
  const pending = heldKeys.get(code);
  if (!pending) return;
  heldKeys.delete(code);
  pending.then((note) => synth.release(note));
}

window.addEventListener('keyup', (event) => releaseKey(event.code));
window.addEventListener('blur', () => {
  for (const code of heldKeys.keys()) releaseKey(code);
});

function onPlace(isXR) {
  if (isXR === null) {
    sceneHelp.textContent = 'Наведи камеру на пол и коснись кольца.';
    return;
  }
  byId('placement').hidden = true;
  byId('place').hidden = true;
  sceneHelp.textContent = isXR
    ? 'Сыграй на клавишах коряги.'
    : 'Положение зафиксировано на экране. Играй на коряге.';
}

function setRoomMode(mode) {
  roomMode = mode;
  byId('control-tip').hidden = true;
  lab.classList.toggle('camera-on', mode === 'camera');
  lab.classList.toggle('xr-active', mode === 'xr');
  cameraButton.setAttribute('aria-label', mode === 'preview' ? 'Камера' : 'Закрыть камеру');
  cameraButton.toggleAttribute('data-active', mode !== 'preview');
  byId('placement').hidden = mode !== 'camera';
  byId('place').hidden = mode !== 'camera';
  byId('scale').value = '100';
  sceneHelp.textContent = {
    preview: 'Сыграй на клавишах, перетащи для поворота или приблизь колесом.',
    camera: 'Перетащи корягу на нужное место, затем нажми «Поставить здесь».',
    xr: 'Наведи камеру на пол и коснись кольца.'
  }[mode];
}

function stopStream() {
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  video.pause();
  video.srcObject = null;
  video.hidden = true;
}

function returnToPreview() {
  stopStream();
  activeSession = null;
  stage?.setPreview('preview');
  setRoomMode('preview');
}

function cameraError(error) {
  switch (error?.name) {
    case 'NotAllowedError':
      return 'Доступ к камере закрыт. Разреши его в настройках браузера.';
    case 'NotFoundError':
      return 'Камера не найдена. Играть можно и без неё.';
    case 'NotReadableError':
      return 'Камера занята. Закрой приложение, которое её использует.';
    default:
      return 'Камеру не удалось открыть. Играть можно без неё.';
  }
}

async function toggleCamera() {
  if (!stage || !mobile || cameraBusy) return;
  const token = ++cameraRevision;
  cameraButton.removeAttribute('data-error');
  if (roomMode !== 'preview') {
    if (activeSession) await activeSession.end().catch(() => {});
    else returnToPreview();
    return;
  }
  if (!window.isSecureContext) {
    cameraButton.setAttribute('data-error', '');
    sceneHelp.textContent = 'Для камеры открой HTTPS-ссылку на сайт.';
    return;
  }

  cameraBusy = true;
  cameraButton.disabled = true;
  synth.unlock().catch(() => {});
  try {
    if (xrSupported) {
      let session;
      try {
        session = await navigator.xr.requestSession('immersive-ar', {
          requiredFeatures: ['hit-test'],
          optionalFeatures: ['dom-overlay', 'anchors'],
          domOverlay: { root: lab }
        });
        if (token !== cameraRevision) {
          await session.end();
          return;
        }
        activeSession = session;
        await stage.startXR(session, returnToPreview);
        setRoomMode('xr');
        return;
      } catch (error) {
        if (session) await session.end().catch(() => {});
        activeSession = null;
        if (error.name === 'NotAllowedError' || error.name === 'SecurityError') throw error;
      }
    }
    if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('Camera unavailable', 'NotFoundError');
    const acquired = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false
    });
    if (token !== cameraRevision) {
      acquired.getTracks().forEach((track) => track.stop());
      return;
    }
    stream = acquired;
    video.srcObject = stream;
    video.hidden = false;
    await video.play();
    if (token !== cameraRevision) {
      stopStream();
      return;
    }
    stream
      .getVideoTracks()
      .forEach((track) => track.addEventListener('ended', returnToPreview, { once: true }));
    stage.setPreview('camera');
    setRoomMode('camera');
  } catch (error) {
    returnToPreview();
    cameraButton.setAttribute('data-error', '');
    sceneHelp.textContent = cameraError(error);
  } finally {
    cameraBusy = false;
    cameraButton.disabled = false;
  }
}

byId('place').addEventListener('click', () => stage?.lockPlacement());
byId('scale').addEventListener('input', (event) => stage?.size(Number(event.target.value) / 100));
cameraButton.addEventListener('click', toggleCamera);
lab.addEventListener('beforexrselect', (event) => {
  if (event.target.closest('button,input')) event.preventDefault();
});
window.addEventListener('pagehide', () => {
  cameraRevision++;
  stopStream();
  activeSession?.end().catch(() => {});
  if (!activeSession && roomMode !== 'preview') returnToPreview();
  if (synth.running) toggleTransport();
});
if (mobile && navigator.xr)
  navigator.xr
    .isSessionSupported('immersive-ar')
    .then((supported) => {
      xrSupported = supported;
    })
    .catch(() => {});

makeStage(byId('canvas-host'), onAction, onPlace, hoverControl)
  .then((view) => {
    stage = view;
    syncControls();
    for (const [effect, value] of Object.entries(synth.effects)) stage.effect(effect, value);
    stage.effect('tempo', (synth.bpm - 60) / 80);
    cameraButton.hidden = !mobile;
    setRoomMode('preview');
  })
  .catch((error) => {
    console.error(error);
    byId('stage').classList.add('fallback');
    sceneHelp.textContent = '3D-модель не загрузилась. Сыграй на экранных клавишах.';
  });
let scopeAt = 0;
function tick(now) {
  synth.updateVisuals();
  if (stage && now - scopeAt >= 33) {
    scopeAt = now;
    stage.scope(synth.readScope(), now);
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
