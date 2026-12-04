import { Synth, keys, melodyKeys, names, voices } from './audio.js';
import { makeStage } from './scene.js';

const $=id=>document.getElementById(id);
const lab=$('lab');
const video=$('room');
const cameraButton=$('camera');
const sceneHelp=$('scene-help');
const accessible=$('accessible-controls');
const mobile=matchMedia('(pointer: coarse)').matches && (navigator.maxTouchPoints>0 || /Android|iPhone|iPad/i.test(navigator.userAgent));
const stepButtons=[[],[]];
const heldKeys=new Map();
const minorNotes=new Set([1,3,6,8,10]);
let stage=null, voice=0, lastStep=-1, transportRevision=0;
let xrSupported=false, activeSession=null, stream=null, roomMode='preview', cameraBusy=false, cameraRevision=0;

function showStatus(text) {
  const status=$('status');
  if (status.textContent!==text) status.textContent=text;
}

const synth=new Synth(frame=>{
  lastStep=frame?.step ?? -1;
  if (frame) frame.fired.forEach(([channel,note])=>stage?.flash(note,channel));
  stage?.pattern(synth.pattern,lastStep);
  summary(frame?.stage);
});

function summary(phase) {
  const shift=synth.octave[voice];
  const mode=synth.running ? (phase || 'Играет')+' · ' : '';
  showStatus(mode+voices[voice].title+(shift?' · '+(shift>0?'+':'')+shift+' октава':'')+' · '+synth.bpm+' BPM');
}

function syncControls() {
  stage?.controls({voice,auto:synth.auto,muted:synth.muted,running:synth.running,waves:synth.wave});
  stage?.pattern(synth.pattern,lastStep);
  stepButtons.forEach((row,v)=>row.forEach((button,k)=>button.setAttribute('aria-pressed',String(synth.pattern[v][k]))));
  summary();
}

function playNote(note,bank) {
  const channel=bank===1?1:voice;
  stage?.flash(note,bank);
  synth.play(channel,note).catch(()=>showStatus('Звук недоступен'));
}

async function toggleTransport() {
  const token=++transportRevision;
  if (synth.running) {
    synth.stop();
    syncControls();
    return;
  }
  try {
    await synth.unlock();
    if (token!==transportRevision) return;
    synth.start();
    syncControls();
  } catch {
    showStatus('Звук недоступен');
  }
}

function updateEffect(id) {
  if (id==='tempo') {
    const next=synth.bpm>=130 ? 70 : synth.bpm+6;
    synth.setTempo(next);
    stage?.effect(id,(next-60)/80);
    return;
  }
  const value=synth.effects[id];
  const next=value>=.92?.08:Math.min(1,value+.16);
  synth.setEffect(id,next);
  stage?.effect(id,next);
}

function onAction(action) {
  switch (action.kind) {
    case 'note': playNote(action.note,action.bank); return;
    case 'transport': toggleTransport(); return;
    case 'step': {
      const row=synth.pattern[action.voice];
      row[action.step]=!row[action.step];
      break;
    }
    case 'wave': synth.nextWave(action.voice); break;
    case 'bass': voice=0; break;
    case 'lead': voice=1; break;
    case 'auto': synth.auto=!synth.auto; break;
    case 'vary': synth.vary(); break;
    case 'octaveDown': synth.octave[voice]=Math.max(-1,synth.octave[voice]-1); break;
    case 'octaveUp': synth.octave[voice]=Math.min(1,synth.octave[voice]+1); break;
    case 'muteBass': synth.muted[0]=!synth.muted[0]; break;
    case 'muteLead': synth.muted[1]=!synth.muted[1]; break;
    case 'effect': updateEffect(action.effect); break;
  }
  syncControls();
}

const effectNames={filter:'Фильтр',delay:'Эхо',dirt:'Грязь',tempo:'Темп'};
const actionNames={transport:'Пуск / стоп',bass:'Бас',lead:'Мелодия',auto:'Автосет',vary:'Сменить бит',
  octaveDown:'Октава ниже',octaveUp:'Октава выше',muteBass:'Отключить или включить бас',muteLead:'Отключить или включить мелодию'};
function labelFor(action) {
  if (action.kind==='note') return (action.bank===1?'Мелодия · ':'')+names[action.note]+' · '+(action.bank===1?melodyKeys:keys)[action.note];
  if (action.kind==='step') return voices[action.voice].title+' · шаг '+(action.step+1);
  if (action.kind==='effect') return effectNames[action.effect];
  if (action.kind==='wave') return 'Форма волны · '+voices[action.voice].title;
  return actionNames[action.kind];
}

function semanticButton(action,label=labelFor(action)) {
  const el=document.createElement('button');
  el.type='button';
  el.setAttribute('aria-label',label);
  if (action.kind==='note') el.dataset.key=minorNotes.has(action.note)?'black':'silver';
  el.addEventListener('click',()=>onAction(action));
  accessible.append(el);
  return el;
}
keys.forEach((key,note)=>semanticButton({kind:'note',note,bank:0}));
melodyKeys.forEach((key,note)=>semanticButton({kind:'note',note,bank:1}));
const codeFor=key=>key===','?'Comma':/^\d$/.test(key)?'Digit'+key:'Key'+key;
const noteBindings=new Map([keys,melodyKeys].flatMap((row,bank)=>row.map((key,note)=>[codeFor(key),{note,bank}])));
Object.keys(actionNames).forEach(kind=>semanticButton({kind}));
Object.keys(effectNames).forEach(effect=>semanticButton({kind:'effect',effect}));
for(let v=0;v<2;v++) semanticButton({kind:'wave',voice:v});
voices.forEach((channel,voiceIndex)=>channel.rhythm.forEach((_,step)=>{
  stepButtons[voiceIndex].push(semanticButton({kind:'step',voice:voiceIndex,step}));
}));
window.addEventListener('keydown',event=>{
  if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || event.target.matches('input, textarea, select, [contenteditable=true]')) return;
  if (event.code==='Space' && !event.target.matches('button')) {
    event.preventDefault();
    toggleTransport();
    return;
  }
  const binding=noteBindings.get(event.code);
  if (!binding) return;
  const {note,bank}=binding;
  event.preventDefault();
  const pending=synth.hold(bank===1?1:voice,note).catch(()=>{showStatus('Звук недоступен');return null;});
  stage?.flash(note,bank);
  heldKeys.set(event.code,pending);
});

function releaseKey(code) {
  const pending=heldKeys.get(code);
  if (!pending) return;
  heldKeys.delete(code);
  pending.then(note=>synth.release(note));
}

window.addEventListener('keyup',event=>releaseKey(event.code));
window.addEventListener('blur',()=>{ for(const code of heldKeys.keys()) releaseKey(code); });

function onPlace(isXR) {
  if (isXR===null) {
    sceneHelp.textContent='Наведи камеру на пол и коснись кольца.';
    return;
  }
  $('placement').hidden=true;
  $('place').hidden=true;
  sceneHelp.textContent=isXR?'Сыграй на клавишах коряги.':'Положение зафиксировано на экране. Играй на коряге.';
}

function setRoomMode(mode) {
  roomMode=mode;
  $('zoom').hidden=mode!=='preview';
  lab.classList.toggle('camera-on',mode==='camera');
  lab.classList.toggle('xr-active',mode==='xr');
  cameraButton.setAttribute('aria-label',mode==='preview'?'Камера':'Закрыть камеру');
  cameraButton.toggleAttribute('data-active',mode!=='preview');
  $('placement').hidden=mode!=='camera';
  $('place').hidden=mode!=='camera';
  $('scale').value='100';
  sceneHelp.textContent={
    preview:'Сыграй на клавишах, перетащи для поворота или приблизь колесом.',
    camera:'Перетащи корягу на нужное место, затем нажми «Поставить здесь».',
    xr:'Наведи камеру на пол и коснись кольца.',
  }[mode];
}

function stopStream() {
  stream?.getTracks().forEach(track=>track.stop());
  stream=null;
  video.pause();
  video.srcObject=null;
  video.hidden=true;
}

function returnToPreview() {
  stopStream();
  activeSession=null;
  stage?.setPreview('preview');
  setRoomMode('preview');
}

function cameraError(error) {
  switch(error?.name) {
    case 'NotAllowedError': return 'Доступ к камере закрыт. Разреши его в настройках браузера.';
    case 'NotFoundError': return 'Камера не найдена. Играть можно и без неё.';
    case 'NotReadableError': return 'Камера занята. Закрой приложение, которое её использует.';
    default: return 'Камеру не удалось открыть. Играть можно без неё.';
  }
}

async function toggleCamera() {
  if (!stage || !mobile || cameraBusy) return;
  const token=++cameraRevision;
  cameraButton.removeAttribute('data-error');
  if (roomMode!=='preview') {
    if (activeSession) await activeSession.end().catch(()=>{});
    else returnToPreview();
    return;
  }
  if (!window.isSecureContext) {
    cameraButton.setAttribute('data-error','');
    sceneHelp.textContent='Для камеры открой HTTPS-ссылку на сайт.';
    return;
  }

  cameraBusy=true;
  cameraButton.disabled=true;
  synth.unlock().catch(()=>{});
  try {
    if (xrSupported) {
      let session;
      try {
        session=await navigator.xr.requestSession('immersive-ar',{
          requiredFeatures:['hit-test'],
          optionalFeatures:['dom-overlay','anchors'],
          domOverlay:{root:lab},
        });
        if (token!==cameraRevision) {
          await session.end();
          return;
        }
        activeSession=session;
        await stage.startXR(session,returnToPreview);
        setRoomMode('xr');
        return;
      } catch (error) {
        if (session) await session.end().catch(()=>{});
        activeSession=null;
        if (error.name==='NotAllowedError' || error.name==='SecurityError') throw error;
      }
    }
    if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('Camera unavailable','NotFoundError');
    const acquired=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
    if (token!==cameraRevision) {
      acquired.getTracks().forEach(track=>track.stop());
      return;
    }
    stream=acquired;
    video.srcObject=stream;
    video.hidden=false;
    await video.play();
    if (token!==cameraRevision) {
      stopStream();
      return;
    }
    stream.getVideoTracks().forEach(track=>track.addEventListener('ended',returnToPreview,{once:true}));
    stage.setPreview('camera');
    setRoomMode('camera');
  } catch (error) {
    returnToPreview();
    cameraButton.setAttribute('data-error','');
    sceneHelp.textContent=cameraError(error);
  } finally {
    cameraBusy=false;
    cameraButton.disabled=false;
  }
}

$('zoom-in').addEventListener('click',()=>stage?.zoom(1.28));
$('zoom-out').addEventListener('click',()=>stage?.zoom(1/1.28));
$('place').addEventListener('click',()=>stage?.lockPlacement());
$('scale').addEventListener('input',event=>stage?.size(Number(event.target.value)/100));
cameraButton.addEventListener('click',toggleCamera);
lab.addEventListener('beforexrselect',event=>{
  if (event.target.closest('button,input')) event.preventDefault();
});
window.addEventListener('pagehide',()=>{
  cameraRevision++;
  stopStream();
  activeSession?.end().catch(()=>{});
  if (!activeSession && roomMode!=='preview') returnToPreview();
  if (synth.running) toggleTransport();
});
if (mobile && navigator.xr) navigator.xr.isSessionSupported('immersive-ar').then(supported=>{ xrSupported=supported; }).catch(()=>{});

makeStage($('canvas-host'),onAction,onPlace).then(view=>{
  stage=view;
  syncControls();
  for (const [effect,value] of Object.entries(synth.effects)) stage.effect(effect,value);
  stage.effect('tempo',(synth.bpm-60)/80);
  cameraButton.hidden=!mobile;
  setRoomMode('preview');
}).catch(error=>{
  console.error(error);
  $('stage').classList.add('fallback');
  sceneHelp.textContent='3D-модель не загрузилась. Сыграй на экранных клавишах.';
});
let scopeAt=0;
function tick(now) {
  synth.updateVisuals();
  if (stage && now-scopeAt>=33) {
    scopeAt=now;
    stage.scope(synth.readScope(),now);
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
