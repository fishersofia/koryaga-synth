export const names=['До','До♯','Ре','Ре♯','Ми','Фа','Фа♯','Соль','Соль♯','Ля','Ля♯','Си','До'];
export const keys=['A','W','S','E','D','F','T','G','Y','H','U','J','K'];
export const melodyKeys=['Z','2','X','3','C','V','5','B','6','N','7','M',','];
export const voices=[
  {title:'Бас', root:36, rhythm:[1,0,0,1,1,0,0,1], presetNote:2},
  {title:'Мелодия', root:60, rhythm:[0,1,0,1,1,0,1,0], presetNote:2},
];
const phases=[
  {title:'Вступление', low:.61, high:.41, stride:[1,3], notes:[[2,2,2,5],[9,9,7,5]]},
  {title:'Развитие', low:.82, high:.72, stride:[1,2], notes:[[2,2,5,0],[9,12,7,5]]},
  {title:'Кульминация', low:1, high:.96, stride:[1,1], notes:[[2,2,5,0],[9,12,10,7]]},
  {title:'Завершение', low:.58, high:.43, stride:[2,2], notes:[[5,0,2,2],[9,7,5,2]]},
];
const rhythms=[
  [[1,0,0,1,1,0,0,1],[0,1,0,0,1,0,1,0]],
  [[1,0,1,0,1,0,1,0],[0,1,0,1,0,1,0,1]],
  [[1,0,0,1,0,0,1,0],[0,0,1,0,1,0,0,1]],
  [[1,0,0,0,1,0,1,0],[0,1,0,0,0,1,1,0]],
];

const melodyPhrase=[0,7,10,5,3,8,7,5,0,5,7,10,8,10,3,2];
const bassPhrase=[0,0,0,0,0,0,0,-2,0,0,0,0,0,0,0,-2];
const harmonics=[
  [
    [[0,.89,.24,.14,.08,.04,.034,.02],[0,0,.18,-.04,0,.029,0,.02]],
    [[0,.82,0,.33,0,.20,0,.095,0,.052],[0,0,.065,0,-.061,0,.070,0,-.03,0]],
    [[0,.83,.33,-.28,.19,-.12,.07,.07,-.04],[0,0,-.14,.20,0,-.09,.05,0,.06]],
  ],
  [
    [[0,.81,.11,-.23,.07,.11,0,-.045],[0,0,.21,0,-.092,0,.047,.03]],
    [[0,.72,.24,.16,0,.22,0,.14],[0,0,-.31,.10,0,.07,0,.07]],
    [[0,.77,0,.06,.24,.11,0,.14,.07],[0,.10,.01,-.14,.06,.07,0,.06,0]],
  ],
];

function plateResponse(ac) {
  const size=Math.floor(ac.sampleRate*1.65);
  const buffer=ac.createBuffer(2,size,ac.sampleRate);
  for (let channel=0;channel<2;channel++) {
    const samples=buffer.getChannelData(channel);
    const predelay=ac.sampleRate*(channel===0?.016:.024);
    let filtered=0;
    for (let i=0;i<size;i++) {
      filtered=.53*filtered+.47*(Math.random()*2-1);
      const envelope=i<predelay?0:(1-i/size)**3.4*Math.min(1,(i-predelay)/380);
      samples[i]=filtered*envelope;
    }
  }
  return buffer;
}

export class Synth {
  constructor(onFrame) {
    this.onFrame=onFrame;
    this.bpm=92;
    this.volume=.72;
    this.effects={filter:.49,delay:.51,dirt:.34};
    this.pattern=voices.map(voice=>voice.rhythm.map(Boolean));
    this.notes=voices.map(voice=>voice.presetNote);
    this.octave=[0,0];
    this.muted=[false,false];
    this.wave=[0,0];
    this.auto=false;
    this.running=false;
    this.frames=[];
    this.scheduled=new Set();
    this.patternIndex=0;
  }

  async unlock() {
    if (!this.ctx) {
      const Context=window.AudioContext || window.webkitAudioContext;
      if (!Context) throw new Error('В этом браузере нет Web Audio.');
      this.ctx=new Context();
      this.createGraph();
    }
    if (this.ctx.state!=='running') await this.ctx.resume();
  }

  createGraph() {
    const ac=this.ctx;
    this.output=ac.createGain();
    this.output.gain.value=this.volume*.66;
    const limiter=ac.createDynamicsCompressor();
    limiter.threshold.value=-16;
    limiter.knee.value=12;
    limiter.ratio.value=8;
    this.output.connect(limiter).connect(ac.destination);
    this.periodic=harmonics.map(bank=>bank.map(([imag,real])=>ac.createPeriodicWave(Float32Array.from(real),Float32Array.from(imag))));
    this.scopes=[ac.createAnalyser(),ac.createAnalyser()];
    for (const scope of this.scopes) scope.fftSize=1024;
    this.scopeData=this.scopes.map(scope=>new Float32Array(scope.fftSize));

    const bass=ac.createGain();
    const lowpass=ac.createBiquadFilter();
    lowpass.type='lowpass';
    lowpass.Q.value=.72;
    const left=ac.createStereoPanner();
    left.pan.value=-.25;
    const dirtGain=ac.createGain();
    const saturator=ac.createWaveShaper();
    saturator.curve=Float32Array.from({length:513},(_,i)=>Math.tanh((i/256-1)*1.95)/Math.tanh(1.95));
    saturator.oversample='2x';
    const bassDry=ac.createGain();
    const bassWet=ac.createGain();
    bass.connect(lowpass);
    lowpass.connect(bassDry).connect(left);
    lowpass.connect(dirtGain).connect(saturator).connect(bassWet).connect(left);
    left.connect(this.scopes[0]).connect(this.output);

    const lead=ac.createGain();
    const tone=ac.createBiquadFilter();
    tone.type='lowpass';
    tone.frequency.value=3250;
    const right=ac.createStereoPanner();
    right.pan.value=.31;
    const echo=ac.createDelay(1);
    echo.delayTime.value=.326;
    const feedback=ac.createGain();
    feedback.gain.value=.40;
    const echoFilter=ac.createBiquadFilter();
    echoFilter.type='lowpass';
    echoFilter.frequency.value=1900;
    const wet=ac.createGain();
    const returnPan=ac.createStereoPanner();
    returnPan.pan.value=-.44;
    tone.connect(right).connect(this.scopes[1]).connect(this.output);
    tone.connect(echo).connect(echoFilter);
    echoFilter.connect(wet).connect(returnPan).connect(this.output);
    echoFilter.connect(feedback).connect(echo);
    lead.connect(tone);
    const space=ac.createConvolver();
    space.buffer=plateResponse(ac);
    const roomCut=ac.createBiquadFilter();
    roomCut.type='highpass';
    roomCut.frequency.value=355;
    const ambience=ac.createGain();
    ambience.gain.value=.21;
    tone.connect(space).connect(roomCut).connect(ambience).connect(this.output);

    // Air transient has the same stereo path as the melody.
    const texture=ac.createBuffer(1,Math.floor(ac.sampleRate*.075),ac.sampleRate);
    const signal=texture.getChannelData(0);
    for (let i=0;i<signal.length;i++) signal[i]=(Math.random()*2-1)*(1-i/signal.length)**3;
    this.noise=texture;
    const high=ac.createBiquadFilter();
    high.type='highpass';
    high.frequency.value=4950;
    high.connect(right);

    this.channel=[bass,lead];
    this.lowpass=lowpass;
    this.echo=echo;
    this.wet=wet;
    this.bassDry=bassDry;
    this.bassWet=bassWet;
    this.dirtGain=dirtGain;
    this.hiss=high;
    for (const effect of Object.keys(this.effects)) this.applyEffect(effect);
    this.setTempo(this.bpm);
  }

  applyEffect(name) {
    if (!this.ctx) return;
    const value=this.effects[name];
    const now=this.ctx.currentTime;
    if (name==='filter') this.lowpass.frequency.setTargetAtTime(115*42**value,now,.046);
    if (name==='delay') this.wet.gain.setTargetAtTime(value*.70,now,.055);
    if (name==='dirt') {
      this.dirtGain.gain.setTargetAtTime(1+value*2.7,now,.04);
      this.bassWet.gain.setTargetAtTime(value*.48,now,.04);
      this.bassDry.gain.setTargetAtTime(1-value*.32,now,.04);
    }
  }

  setEffect(name,value) {
    this.effects[name]=value;
    this.applyEffect(name);
  }

  setTempo(value) {
    this.bpm=value;
    if (this.ctx) this.echo.delayTime.setTargetAtTime(30/value,this.ctx.currentTime,.075);
  }

  vary() {
    this.patternIndex=(this.patternIndex+1)%rhythms.length;
    this.pattern=rhythms[this.patternIndex].map(row=>row.map(Boolean));
  }

  async play(voice,index) {
    this.notes[voice]=index;
    await this.unlock();
    this.trigger(voice,index,this.ctx.currentTime+.008,1,false);
  }

  async hold(voice,index) {
    this.notes[voice]=index;
    await this.unlock();
    return this.trigger(voice,index,this.ctx.currentTime+.008,.88,false,true);
  }

  release(note) {
    if (!note || note.released || !this.scheduled.has(note)) return;
    note.released=true;
    const time=this.ctx.currentTime;
    note.envelope.gain.cancelAndHoldAtTime(time);
    note.envelope.gain.setTargetAtTime(.0001,time,note.releaseTime);
    for (const oscillator of note.oscillators) oscillator.stop(Math.max(time+note.releaseTime*7,note.time+.012));
  }

  nextWave(voice) {
    this.wave[voice]=(this.wave[voice]+1)%harmonics[voice].length;
  }

  readScope() {
    if (!this.scopes || this.ctx.state!=='running') return null;
    this.scopes.forEach((scope,voice)=>scope.getFloatTimeDomainData(this.scopeData[voice]));
    return this.scopeData;
  }

  trigger(voice,index,time,velocity,fromSequence,held=false) {
    const ac=this.ctx;
    const bass=voice===0;
    const frequency=440*2**((voices[voice].root+index+this.octave[voice]*12-69)/12);
    const length=bass?.43:.87;
    const fundamental=ac.createOscillator();
    const texture=ac.createOscillator();
    const textureLevel=ac.createGain();
    const envelope=ac.createGain();
    envelope.gain.value=.0001;
    const wave=this.periodic[voice][this.wave[voice]];
    if (bass) fundamental.type='sine';
    else fundamental.setPeriodicWave(wave);
    texture.setPeriodicWave(wave);
    fundamental.frequency.setValueAtTime(bass?frequency*1.77:frequency,time);
    if (bass) fundamental.frequency.exponentialRampToValueAtTime(frequency,time+.097);
    texture.frequency.value=bass?frequency:frequency*1.008;
    textureLevel.gain.value=bass?.30:.23;
    fundamental.connect(envelope);
    texture.connect(textureLevel).connect(envelope);
    let colour;
    if (bass) envelope.connect(this.channel[voice]);
    else {
      colour=ac.createBiquadFilter();
      colour.type='lowpass';
      colour.Q.value=.62;
      colour.frequency.setValueAtTime(Math.min(6000,frequency*11.4),time);
      colour.frequency.exponentialRampToValueAtTime(Math.max(535,frequency*3.2),time+.25);
      envelope.connect(colour).connect(this.channel[voice]);
    }

    const oscillators=[fundamental,texture];
    let flutterDepth;
    let haloLevel;
    if (!bass) {
      const halo=ac.createOscillator();
      halo.type='sine';
      halo.frequency.value=frequency*1.5;
      halo.detune.value=-5;
      haloLevel=ac.createGain();
      haloLevel.gain.setValueAtTime(.018,time);
      haloLevel.gain.linearRampToValueAtTime(.096,time+.17);
      halo.connect(haloLevel).connect(envelope);
      oscillators.push(halo);
      const flutter=ac.createOscillator();
      flutterDepth=ac.createGain();
      flutter.frequency.value=4.15;
      flutterDepth.gain.value=5.4;
      flutter.connect(flutterDepth).connect(texture.detune);
      oscillators.push(flutter);
    }
    const peak=(bass?.43:.26)*Math.max(.018,velocity);
    envelope.gain.setValueAtTime(.0001,time);
    envelope.gain.exponentialRampToValueAtTime(peak,time+(bass?.008:.032));
    envelope.gain.exponentialRampToValueAtTime(Math.max(.0002,peak*(held?(bass?.25:.46):(bass?.31:.46))),time+length*.4);
    if (!held) envelope.gain.exponentialRampToValueAtTime(.0001,time+length);
    const registration={envelope,time,fromSequence,oscillators,releaseTime:bass?.045:.125};
    this.scheduled.add(registration);
    fundamental.onended=()=>{
      this.scheduled.delete(registration);
      oscillators.forEach(oscillator=>oscillator.disconnect());
      flutterDepth?.disconnect();
      haloLevel?.disconnect();
      colour?.disconnect();
      textureLevel.disconnect();
      envelope.disconnect();
    };
    oscillators.forEach(oscillator=>{
      oscillator.start(time);
      if (!held) oscillator.stop(time+length+.024);
    });
    if (!bass && fromSequence) {
      const hit=ac.createBufferSource();
      const air=ac.createGain();
      hit.buffer=this.noise;
      air.gain.value=.12*velocity;
      hit.connect(air).connect(this.hiss);
      hit.start(time);
      hit.onended=()=>{hit.disconnect();air.disconnect();};
    }
    return registration;
  }

  start() {
    if (this.running) return;
    this.running=true;
    this.count=0;
    this.nextTime=this.ctx.currentTime+.045;
    this.pump();
    this.timer=setInterval(()=>this.pump(),24);
  }

  stop() {
    if (!this.running) return;
    clearInterval(this.timer);
    this.running=false;
    this.frames.length=0;
    const now=this.ctx.currentTime;
    for (const note of this.scheduled) {
      if (!note.fromSequence) continue;
      if (note.time>now) {
        note.envelope.gain.cancelScheduledValues(now);
        note.envelope.gain.setValueAtTime(.0001,now);
      } else {
        note.envelope.gain.cancelAndHoldAtTime(now);
        note.envelope.gain.setTargetAtTime(.0001,now,.025);
      }
    }
    this.onFrame(null);
  }

  pump() {
    const now=this.ctx.currentTime;
    if (this.nextTime < now-.15) this.nextTime=now+.025;
    while (this.nextTime<now+.09) {
      const step=this.count%8;
      const cycle=this.count%64;
      const phaseIndex=Math.floor(cycle/16);
      const phase=phases[phaseIndex];
      const nextPhase=phases[(phaseIndex+1)%phases.length];
      const t=(cycle%16)/16;
      const easing=t*t*(3-2*t);
      const fired=[];
      for (let voice=0;voice<2;voice++) {
        if (this.muted[voice] || !this.pattern[voice][step]) continue;
        if (this.auto && Math.floor(this.count/8+step)%phase.stride[voice]!==0) continue;
        const offset=(voice===0?bassPhrase:melodyPhrase)[cycle%16];
        const pitch=this.notes[voice]+offset;
        const phraseNote=pitch>=0&&pitch<=12?pitch:(pitch+24)%12;
        const index=this.auto?phase.notes[voice][Math.floor(cycle/4)%4]:phraseNote;
        const from=voice===0?phase.low:phase.high;
        const to=voice===0?nextPhase.low:nextPhase.high;
        const level=this.auto ? from+(to-from)*easing : step%2?.70:voice===0?.94:.89;
        this.trigger(voice,index,this.nextTime,level,true);
        fired.push([voice,index]);
      }
      this.frames.push({time:this.nextTime,step,fired,stage:this.auto?phase.title:''});
      this.count++;
      this.nextTime+=(30/this.bpm)*(step%2?.89:1.11);
    }
  }

  updateVisuals() {
    if (!this.running) return;
    const now=this.ctx.currentTime;
    while (this.frames[0]?.time<=now) this.onFrame(this.frames.shift());
  }
}
