import * as T from './vendor/three.module.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';

const colours={cream:'#b6c0c5',dark:'#131718',silver:'#aebbc0',green:'#93ff55'};
const whiteNotes=[0,2,4,5,7,9,11,12];
const blackNotes=[[1,0],[3,1],[6,3],[8,4],[10,5]];
const mat=(color,roughness=.55,metalness=.1)=>new T.MeshStandardMaterial({color,roughness,metalness});
const hardware={
  case:mat('#14191b',.58,.53), plate:mat('#939da2',.34,.83), screw:mat('#b9c3c5',.34,.88),
  rubber:mat('#151719',.82,.02), cable:mat('#242828',.75,.11),
};
const box=(x,y,z,material)=>new T.Mesh(new T.BoxGeometry(x,y,z),material);
const tube=(points,r,material)=>new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(x=>new T.Vector3(...x))),28,r,7,false),material);
const cylinder=(a,b,h,material,sides=22)=>new T.Mesh(new T.CylinderGeometry(a,b,h,sides),material);

function keyPatina(dark,seed) {
  const panel=document.createElement('canvas');
  panel.width=128;
  panel.height=384;
  const g=panel.getContext('2d');
  const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const shade=g.createLinearGradient(0,0,0,384);
  shade.addColorStop(0,dark?'#303b3b':'#d7dcda');
  shade.addColorStop(.64,dark?'#181c1d':'#bfc4bd');
  shade.addColorStop(1,dark?'#3b4544':'#928f81');
  g.fillStyle=shade;
  g.fillRect(0,0,128,384);
  for (let i=0;i<800;i++) {
    const x=next()*128,y=next()*384;
    g.fillStyle=i%5?'rgba(26,31,29,.11)':'rgba(248,245,219,.32)';
    g.fillRect(x,y,1+next()*2,1+next()*3);
  }
  for (let i=0;i<37;i++) {
    const x=next()*128,y=next()*384;
    g.beginPath();
    g.moveTo(x,y);
    g.lineTo(x+(next()-.45)*13,y+3+next()*25);
    g.lineWidth=.2+next()*.85;
    g.strokeStyle=i%3?'rgba(226,237,228,.29)':'rgba(62,58,43,.44)';
    g.stroke();
  }
  for (const x of [0,128]) {
    const edge=g.createLinearGradient(x,0,x===0?18:110,0);
    edge.addColorStop(0,'rgba(24,22,17,.59)');
    edge.addColorStop(1,'rgba(24,22,17,0)');
    g.fillStyle=edge;
    g.fillRect(x===0?0:109,0,19,384);
  }
  const map=new T.CanvasTexture(panel);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=8;
  return map;
}

function keyShape(width,depth,height) {
  const x=width/2,z=depth/2,r=.011;
  const shape=new T.Shape();
  shape.moveTo(-x+r,-z);
  shape.lineTo(x-r,-z);
  shape.quadraticCurveTo(x,-z,x,-z+r);
  shape.lineTo(x,z-r);
  shape.quadraticCurveTo(x,z,x-r,z);
  shape.lineTo(-x+r,z);
  shape.quadraticCurveTo(-x,z,-x,z-r);
  shape.lineTo(-x,-z+r);
  shape.quadraticCurveTo(-x,-z,-x+r,-z);
  const geom=new T.ExtrudeGeometry(shape,{
    depth:height,bevelEnabled:true,bevelSegments:2,steps:1,curveSegments:5,bevelSize:.003,bevelThickness:.004,
  });
  geom.rotateX(-Math.PI/2);
  geom.translate(0,-height/2,0);
  const position=geom.getAttribute('position');
  const uv=geom.getAttribute('uv');
  for(let i=0;i<uv.count;i++) uv.setXY(i,position.getX(i)/width+.5,position.getZ(i)/depth+.5);
  return geom;
}

function contactShadow() {
  const canvas=document.createElement('canvas');
  canvas.width=256;
  canvas.height=128;
  const g=canvas.getContext('2d');
  g.translate(128,64);
  g.scale(1,.30);
  const gradient=g.createRadialGradient(0,0,9,0,0,118);
  gradient.addColorStop(0,'rgba(49,44,31,.37)');
  gradient.addColorStop(.58,'rgba(49,44,31,.23)');
  gradient.addColorStop(1,'rgba(49,44,31,0)');
  g.fillStyle=gradient;
  g.fillRect(-128,-214,256,428);
  const map=new T.CanvasTexture(canvas);
  const mesh=new T.Mesh(new T.PlaneGeometry(5.25,2.9),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
  mesh.rotation.x=-Math.PI/2;
  mesh.position.y=-.008;
  return mesh;
}

const marks={
  transport:[[[-.35,-.65],[.63,0],[-.35,.65],[-.35,-.65]]],
  bass:[[[-.74,.44],[-.34,.44],[-.34,.07],[.08,.07],[.08,-.32],[.67,-.32]]],
  lead:[[[-.77,.23],[-.51,.23],[-.21,-.51],[.08,.44],[.36,-.62],[.74,-.62]]],
  auto:[[[-.68,0],[-.41,-.43],[.38,-.43],[.68,0],[.38,.43],[-.41,.43],[-.68,0]],[[-.57,-.61],[-.38,-.43],[-.61,-.27]]],
  vary:[[[-.69,-.38],[-.35,-.38],[.26,.41],[.67,.41]],[[.44,.19],[.67,.41],[.44,.62]],[[-.69,.41],[-.35,.41],[.26,-.38],[.67,-.38]],[[.43,-.60],[.67,-.38],[.43,-.15]]],
  octaveDown:[[[-.62,0],[.62,0]],[[-.37,.27],[0,.66],[.37,.27]]],
  octaveUp:[[[-.62,0],[.62,0]],[[0,-.6],[0,.6]],[[-.35,-.24],[0,-.65],[.35,-.24]]],
  muteBass:[[[-.64,.42],[-.28,.42],[-.28,0],[.04,0],[.04,-.43],[.64,-.43]],[[-.48,-.58],[.49,.6]]],
  muteLead:[[[-.68,.22],[-.47,.22],[-.14,-.47],[.10,.47],[.36,-.49],[.68,-.49]],[[-.45,-.58],[.41,.57]]],
  filter:[[[-.65,-.42],[.67,-.42],[.13,.14],[.13,.61],[-.13,.46],[-.13,.14],[-.65,-.42]]],
  delay:[[[-.47,-.25],[-.47,.25]],[[0,-.53],[0,.53]],[[.48,-.26],[.48,.26]]],
  dirt:[[[-.72,.44],[-.32,.44],[-.32,-.48],[.19,-.48],[.19,.25],[.69,.25]]],
  tempo:[[[-.61,.51],[0,-.56],[.61,.51],[-.61,.51]],[[0,.20],[.29,-.45]]],
  waveBass:[[[-.7,.45],[-.44,.41],[-.10,-.61],[.12,.46],[.42,.42],[.7,.29]]],
  waveLead:[[[-.7,.19],[-.45,-.45],[-.20,.59],[.07,-.60],[.37,.46],[.7,-.19]]],
};

function stamp(mark,width=.15,height=.049){
  const canvas=document.createElement('canvas');
  canvas.width=192;
  canvas.height=92;
  const g=canvas.getContext('2d');
  g.fillStyle='#111719';
  g.fillRect(0,0,192,92);
  g.strokeStyle='#4b595c';
  g.strokeRect(3,3,186,86);
  g.strokeStyle='#e2eee9';
  g.lineWidth=7;
  g.lineJoin='round';
  g.lineCap='round';
  for (const stroke of marks[mark]) {
    g.beginPath();
    stroke.forEach(([x,y],i)=>{
      if (i===0) g.moveTo(96+x*62,46+y*38);
      else g.lineTo(96+x*62,46+y*38);
    });
    g.stroke();
  }
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map:texture,toneMapped:false}));
  mesh.rotation.x=-Math.PI/2;
  return mesh;
}

function workshopLight(renderer) {
  const panel=document.createElement('canvas');
  panel.width=512;
  panel.height=256;
  const g=panel.getContext('2d');
  g.fillStyle='#292d30';
  g.fillRect(0,0,512,256);
  g.fillStyle='#828f95';
  g.fillRect(0,16,512,39);
  g.fillStyle='#f8feff';
  g.fillRect(76,51,134,41);
  g.fillRect(289,56,49,71);
  g.fillStyle='#a1bcc2';
  g.fillRect(390,104,75,27);
  g.fillStyle='#567256';
  g.fillRect(8,104,36,31);
  const texture=new T.CanvasTexture(panel);
  texture.mapping=T.EquirectangularReflectionMapping;
  texture.colorSpace=T.SRGBColorSpace;
  const pmrem=new T.PMREMGenerator(renderer);
  const target=pmrem.fromEquirectangular(texture);
  pmrem.dispose();
  texture.dispose();
  return target.texture;
}

function castMetal(source) {
  const original=source.map;
  const panel=document.createElement('canvas');
  panel.width=original.image.width;
  panel.height=original.image.height;
  const g=panel.getContext('2d');
  g.filter='grayscale(100%) contrast(122%) brightness(121%)';
  g.drawImage(original.image,0,0);
  g.filter='none';
  let noise=71;
  const next=()=>{ noise=(Math.imul(noise,1664525)+1013904223)>>>0;return noise/4294967296; };
  for (let i=0;i<925;i++) {
    const x=next()*panel.width;
    const y=next()*panel.height;
    const length=1.5+next()*16;
    g.strokeStyle=i%4?'rgba(26,35,39,.2)':'rgba(221,233,238,.36)';
    g.lineWidth=next()*.85+.18;
    g.beginPath();
    g.moveTo(x,y);
    g.lineTo(x+length,y+length*(next()*.42-.24));
    g.stroke();
  }
  const map=new T.CanvasTexture(panel);
  map.flipY=original.flipY;
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=8;
  const material=source.clone();
  material.map=map;
  material.color.set('#c5d2d7');
  material.metalness=.64;
  material.metalnessMap=null;
  material.roughness=.84;
  material.envMapIntensity=1.24;
  return material;
}

function oscilloscope() {
  const face=document.createElement('canvas');
  face.width=384;
  face.height=128;
  const g=face.getContext('2d');
  const texture=new T.CanvasTexture(face);
  texture.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(.79,.24),new T.MeshBasicMaterial({map:texture,toneMapped:false}));
  mesh.rotation.x=-Math.PI/2;
  let at=0;
  let wasSilent=false;

  function draw(data,now) {
    if (now-at<33) return;
    at=now;
    const silent=!data;
    if (silent && wasSilent) return;
    wasSilent=silent;
    g.fillStyle='#09120d';
    g.fillRect(0,0,384,128);
    g.strokeStyle='#183124';
    g.lineWidth=1;
    g.beginPath();
    for(let x=15;x<384;x+=24){g.moveTo(x,0);g.lineTo(x,128);}
    for(let y=8;y<128;y+=16){g.moveTo(0,y);g.lineTo(384,y);}
    g.stroke();
    g.strokeStyle='#243f2b';
    g.strokeRect(5,5,374,118);
    g.beginPath();
    g.moveTo(276,8);
    g.lineTo(276,120);
    g.stroke();

    for (let voice=0;voice<2;voice++) {
      const row=data?.[voice];
      const y=voice===0?36:89;
      let start=0;
      if (row) {
        while (start<row.length/3 && !(row[start]<0 && row[start+1]>=0)) start++;
        if (start>=row.length/3) start=0;
      }
      g.strokeStyle=voice===0?'#a6ff68':'#66ceaa';
      g.shadowColor=g.strokeStyle;
      g.shadowBlur=8;
      g.lineWidth=2;
      g.beginPath();
      for (let x=10;x<266;x++) {
        const sample=row?.[start+Math.floor((x-10)*1.6)] ?? 0;
        const yy=y-Math.max(-26,Math.min(26,sample*143));
        if (x===10) g.moveTo(x,yy); else g.lineTo(x,yy);
      }
      g.stroke();
    }
    g.strokeStyle='#8adc77';
    g.lineWidth=1.3;
    g.shadowBlur=6;
    g.beginPath();
    for (let i=0;i<352;i+=3) {
      const a=data?.[0][i] ?? 0;
      const b=data?.[1][i+31] ?? 0;
      const x=329+Math.max(-45,Math.min(45,(a+b*.41)*204));
      const y=64+Math.max(-50,Math.min(50,(b-a*.30)*212));
      if (i===0) g.moveTo(x,y); else g.lineTo(x,y);
    }
    g.stroke();
    g.shadowBlur=0;
    texture.needsUpdate=true;
  }
  draw(null,100);
  return {mesh,draw};
}

export async function makeStage(host,onAction,onPlace) {
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
  renderer.setClearColor(0,0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.8));
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.08;
  renderer.xr.enabled=true;
  renderer.xr.setReferenceSpaceType('local');

  const scene=new T.Scene();
  scene.environment=workshopLight(renderer);
  const camera=new T.OrthographicCamera(-3,3,2,-2,.05,30);
  camera.position.set(.12,3.8,5.25);
  camera.lookAt(0,.62,0);
  const glow=new T.HemisphereLight('#ecf6fa','#3c4248',1.8);
  const keyLight=new T.DirectionalLight('#edfaff',3.3);
  keyLight.position.set(-2.9,6.1,3.7);
  const cool=new T.DirectionalLight('#d5fff3',1.4);
  cool.position.set(3.2,3.1,-3.7);
  scene.add(glow,keyLight,cool);

  let asset;
  try {
    asset=await new GLTFLoader().loadAsync(new URL('./assets/dead_tree_trunk_02_1k.gltf',import.meta.url).href);
  } catch (error) {
    renderer.dispose();
    throw error;
  }
  asset.scene.traverse(node=>{ if (node.isMesh && node.material.map) node.material=castMetal(node.material); });
  const canvas=renderer.domElement;
  canvas.setAttribute('aria-hidden','true');
  host.append(canvas);

  const rig=new T.Group();
  scene.add(rig);
  const base=new T.Group();
  rig.add(base);
  base.add(asset.scene);
  asset.scene.updateMatrixWorld(true);
  const surfacePicker=new T.Raycaster();
  const up=new T.Vector3(0,-1,0);
  const heightAt=(x,z,fallback=.44)=>{
    surfacePicker.set(new T.Vector3(x,3,z),up);
    return surfacePicker.intersectObject(asset.scene,true)[0]?.point.y ?? fallback;
  };
  const playable=[];
  const boards=[[],[]];
  const piano=[[],[]];
  const knobs={};
  const pads={};
  const waveLeds=[];
  const attach=(mesh,action)=>{
    mesh.userData.action=action;
    playable.push(mesh);
  };

  const patina={
    white:Array.from({length:6},(_,i)=>keyPatina(false,77+i*61)),
    black:Array.from({length:4},(_,i)=>keyPatina(true,127+i*93)),
  };
  const copper=mat('#766756',.64,.72);
  for (const [bank,x,y,z,width,depth] of [[0,-.22,.479,.432,1.52,.40],[1,1.25,.530,.469,1.21,.357]]) {
    const keyboard=new T.Group();
    keyboard.position.set(x,y,z);
    base.add(keyboard);
    const chassis=box(width,.086,depth,hardware.case);
    chassis.position.y=-.034;
    keyboard.add(chassis);
    const mount=box(width-.021,.025,depth-.023,hardware.plate);
    mount.position.set(0,.012,-.003);
    keyboard.add(mount);
    const backRail=box(width-.038,.022,.035,copper);
    backRail.position.set(0,.031,-depth*.445);
    keyboard.add(backRail);
    const pitch=(width-.045)/8;
    const whiteGeo=keyShape(pitch-.017,depth-.055,.039);
    const blackGeo=keyShape(pitch*.52,depth*.53,.060);
    const createKey=(note,posX,baseY,z,black)=>{
      const map=patina[black?'black':'white'][note%(black?4:6)];
      const surface=new T.MeshStandardMaterial({
        map,bumpMap:map,bumpScale:.006,roughness:black?.52:.39,metalness:black?.21:.35,
      });
      const mesh=new T.Mesh(black?blackGeo:whiteGeo,surface);
      mesh.position.set(posX,baseY,z);
      keyboard.add(mesh);
      attach(mesh,{kind:'note',note,bank});
      piano[bank][note]={mesh,base:baseY,material:surface};
    };
    whiteNotes.forEach((note,i)=>createKey(note,(i-3.5)*pitch,.040,.011,false));
    blackNotes.forEach(([note,i])=>createKey(note,(i-3)*pitch,.080,-depth*.153,true));

    for (const side of [-1,1]) {
      const px=side*(width/2-.021);
      const localX=x+side*(width/2-.08);
      const near=z-depth/2;
      const footZ=near-.065;
      const realY=heightAt(localX,footZ,y-.13);
      const bracket=box(.095,.027,.20,hardware.plate);
      bracket.position.set(localX,Math.min(y-.025,realY+.021),footZ+.028);
      bracket.rotation.x=-.11;
      base.add(bracket);
      base.add(tube([
        [localX,bracket.position.y,footZ-.046],[localX,bracket.position.y+.031,footZ+.034],[localX,y-.029,near+.053],
      ],.021,hardware.plate));
      for (const direction of [-1,1]) {
        const screw=cylinder(.016,.016,.010,hardware.screw,16);
        screw.position.set(px,.025,direction*(depth/2-.040));
        const notch=box(.020,.002,.003,hardware.rubber);
        notch.position.copy(screw.position).add(new T.Vector3(0,.0055,0));
        keyboard.add(screw,notch);
      }
    }
    const indicator=cylinder(.012,.014,.006,new T.MeshStandardMaterial({
      color:bank?'#394f3b':'#262d28',emissive:bank?'#6def55':'#325630',emissiveIntensity:bank?.8:.52,
    }),12);
    indicator.position.set(-width*.39,.045,-depth*.449);
    keyboard.add(indicator);
    const shadowSeal=box(width-.083,.021,.017,hardware.rubber);
    shadowSeal.position.set(0,.017,depth*.462);
    keyboard.add(shadowSeal);
  }
  base.add(tube([[1.37,.51,.31],[1.44,.60,.23],[1.50,.64,.08],[1.53,.61,-.065]],.012,hardware.cable));

  for (let voice=0;voice<2;voice++) {
    for (let step=0;step<8;step++) {
      const x=.14+step*.173;
      const z=voice ? .063 : -.098;
      const y=heightAt(x,z)+.025;
      const ring=cylinder(.052,.057,.024,hardware.plate,19);
      ring.position.set(x,y,z);
      base.add(ring);
      const surface=mat('#151818',.47,.35);
      const cap=cylinder(.037,.045,.038,surface,16);
      cap.position.set(x,y+.028,z);
      base.add(cap);
      attach(cap,{kind:'step',voice,step});
      boards[voice][step]={material:surface,mesh:cap,on:false};
    }
  }

  for (const [effect,x,z,colour] of [
    ['filter',-1.22,.19,'#1b2020'],
    ['delay',-1.44,.15,'#282c2d'],
    ['dirt',1.59,.01,'#202322'],
    ['tempo',1.79,-.08,'#242b2b'],
  ]) {
    const y=heightAt(x,z)+.02;
    const ring=cylinder(.073,.079,.023,hardware.plate);
    ring.position.set(x,y,z);
    base.add(ring);
    const pivot=new T.Group();
    pivot.position.set(x,y+.045,z);
    base.add(pivot);
    const cap=cylinder(.054,.065,.069,mat(colour,.51,.28),26);
    pivot.add(cap);
    const mark=box(.008,.003,.042,mat('#9bd26b',.43,.34));
    mark.position.set(0,.036,.023);
    pivot.add(mark);
    knobs[effect]=pivot;
    attach(cap,{kind:'effect',effect});
    const label=stamp(effect,.117,.058);
    label.position.set(x,y+.071,z+.121);
    base.add(label);
    attach(label,{kind:'effect',effect});
  }

  const controls=[
    ['bass',-.97,-.188],['lead',-.775,-.188],['auto',-.58,-.188],['vary',-.385,-.188],
    ['octaveDown',-.99,-.030],['octaveUp',-.795,-.030],['muteBass',-.60,-.030],['muteLead',-.405,-.030],
  ];
  for (const [id,x,z] of controls) {
    const y=heightAt(x,z)+.029;
    const rim=box(.149,.027,.107,hardware.plate);
    rim.position.set(x,y,z);
    base.add(rim);
    const material=mat('#181d1e',.39,.55);
    const cap=box(.129,.038,.086,material);
    cap.position.set(x,y+.021,z);
    base.add(cap);
    const print=stamp(id,.105,.068);
    print.position.set(x,y+.042,z);
    base.add(print);
    const ledMaterial=mat('#23302b',.37,.35);
    const led=cylinder(.011,.013,.009,ledMaterial,10);
    led.position.set(x-.052,y+.046,z-.035);
    base.add(led);
    pads[id]={material,ledMaterial};
    for (const hit of [cap,print]) attach(hit,{kind:id});
  }

  for (const [id,x,z] of [['bass',.05,-.10],['lead',.05,.065]]) {
    const label=stamp(id,.098,.052);
    label.position.set(x,heightAt(x,z)+.070,z);
    base.add(label);
  }

  const scope=oscilloscope();
  const scopePanel=box(.862,.058,.294,hardware.plate);
  scopePanel.position.set(.66,.690,-.282);
  scopePanel.rotation.x=-.04;
  scope.mesh.position.set(.66,.722,-.282);
  base.add(scopePanel,scope.mesh);
  for (let voice=0;voice<2;voice++) {
    const x=1.20+voice*.174, z=-.243;
    const y=Math.max(.678,heightAt(x,z)+.041);
    const plate=box(.123,.038,.115,hardware.case);
    plate.position.set(x,y,z);
    const face=stamp(voice?'waveLead':'waveBass',.103,.084);
    face.position.set(x,y+.021,z);
    base.add(plate,face);
    attach(plate,{kind:'wave',voice});
    attach(face,{kind:'wave',voice});
    waveLeds[voice]=Array.from({length:3},(_,i)=>{
      const light=mat('#14201b',.35,.41);
      const led=cylinder(.009,.009,.009,light,10);
      led.position.set(x+(i-1)*.025,y+.026,z+.047);
      base.add(led);
      return light;
    });
  }

  const leverBase=box(.13,.027,.19,hardware.plate);
  const sx=-1.24,sz=.365,sy=heightAt(sx,sz,.38)+.009;
  leverBase.position.set(sx,sy,sz);
  base.add(leverBase);
  const lever=cylinder(.021,.025,.096,hardware.screw,14);
  lever.position.set(sx,sy+.051,sz);
  lever.rotation.x=-.37;
  base.add(lever);
  const playStamp=stamp('transport',.105,.075);
  playStamp.position.set(sx,sy+.052,sz+.137);
  base.add(playStamp);
  for(const hit of [leverBase,lever,playStamp]) attach(hit,{kind:'transport'});

  for (const [x,z] of [[-.51,-.14],[-.22,-.16],[.09,-.24]]) {
    const y=heightAt(x,z);
    const jack=cylinder(.044,.045,.022,hardware.screw,16);
    jack.position.set(x,y+.012,z);
    const hole=cylinder(.021,.021,.005,hardware.rubber,14);
    hole.position.set(x,y+.026,z);
    base.add(jack,hole);
  }
  base.add(tube([[-.51,.45,-.14],[-.46,.82,-.22],[-.29,.94,-.32],[-.13,.91,-.36],[.09,.61,-.24]],.016,hardware.cable));
  base.add(tube([[-.22,.55,-.16],[-.15,.84,-.14],[.02,.92,-.27],[.18,.79,-.36],[.32,.60,-.04]],.013,mat('#3c4647',.76,.12)));

  const boxBounds=new T.Box3().setFromObject(asset.scene);
  base.position.y=-boxBounds.min.y;
  const shadow=contactShadow();
  rig.add(shadow);
  const reticle=new T.Mesh(new T.RingGeometry(.105,.13,40).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#9efb82',side:T.DoubleSide}));
  reticle.visible=false;
  scene.add(reticle);

  let mode='preview', manualLocked=false, offsetX=0,offsetZ=0, userScale=1, grab=null;
  let orbitYaw=.028, orbitPitch=.55, pitchChanged=false, viewZoom=1;
  let pinch=null;
  const pointers=new Map();
  let session=null, hitSource=null, localSpace=null, positionHit=null, anchor=null;
  let xrPlaced=false, placedYaw=0, xrRevision=0;
  let containerW=1,containerH=1;

  function positionCamera() {
    const radius=6.6;
    camera.position.set(
      Math.sin(orbitYaw)*Math.cos(orbitPitch)*radius,
      .62+Math.sin(orbitPitch)*radius,
      Math.cos(orbitYaw)*Math.cos(orbitPitch)*radius
    );
    camera.lookAt(0,.62,0);
    camera.updateMatrixWorld();
  }

  function layout() {
    containerW=Math.max(1,host.clientWidth);
    containerH=Math.max(1,host.clientHeight);
    const aspect=containerW/containerH;
    if (!pitchChanged) orbitPitch=aspect<.76?.82:.55;
    positionCamera();
    const halfY=Math.max(1.75,2.83/aspect);
    camera.top=halfY;
    camera.bottom=-halfY;
    camera.left=-halfY*aspect;
    camera.right=halfY*aspect;
    camera.zoom=viewZoom;
    camera.updateProjectionMatrix();
    if (!renderer.xr.isPresenting) renderer.setSize(containerW,containerH,false);
  }

  function updateZoom(next) {
    viewZoom=T.MathUtils.clamp(next,.62,2.85);
    camera.zoom=viewZoom;
    camera.updateProjectionMatrix();
  }

  new ResizeObserver(layout).observe(host);
  layout();

  const pointing=new T.Raycaster();
  const coords=new T.Vector2();
  const hitControl=()=>pointing.intersectObjects(playable,false)[0]?.object.userData.action;
  const rayClick=()=>{
    const action=hitControl();
    if (action) onAction(action);
  };

  function setPreview(modeName) {
    mode=modeName;
    shadow.material.color.set(modeName==='preview' ? '#030302' : '#ffffff');
    manualLocked=false;
    offsetX=0;
    offsetZ=0;
    userScale=modeName==='camera'?.88:1;
    orbitYaw=.028;
    pitchChanged=false;
    viewZoom=1;
    rig.visible=true;
    rig.position.set(0,0,modeName==='camera'?-.11:0);
    rig.rotation.set(0,-.055,0);
    rig.scale.setScalar(userScale);
    reticle.visible=false;
    layout();
  }

  function pointerRay(event) {
    const bounds=canvas.getBoundingClientRect();
    coords.set((event.clientX-bounds.left)/bounds.width*2-1,-(event.clientY-bounds.top)/bounds.height*2+1);
    pointing.setFromCamera(coords,camera);
  }

  const gap=()=>{
    const [a,b]=pointers.values();
    return Math.max(12,Math.hypot(a.x-b.x,a.y-b.y));
  };

  canvas.addEventListener('pointerdown',event=>{
    if (event.button!==0 || mode==='xr') return;
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    canvas.setPointerCapture(event.pointerId);
    if (pointers.size===2 && mode==='preview') {
      pinch={distance:gap(),zoom:viewZoom};
      grab=null;
      return;
    }
    if (pointers.size!==1) return;
    grab={pointer:event.pointerId,x:event.clientX,y:event.clientY,yaw:orbitYaw,pitch:orbitPitch,offsetX,offsetZ,moved:false};
  });

  canvas.addEventListener('pointermove',event=>{
    if (pointers.has(event.pointerId)) pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if (pinch && pointers.size>=2) {
      updateZoom(pinch.zoom*gap()/pinch.distance);
      return;
    }
    if (grab?.pointer!==event.pointerId) {
      if (event.pointerType==='mouse') {
        pointerRay(event);
        canvas.style.cursor=hitControl()?'pointer':'grab';
      }
      return;
    }
    const dx=event.clientX-grab.x;
    const dy=event.clientY-grab.y;
    if (!grab.moved && Math.hypot(dx,dy)<6) return;
    grab.moved=true;
    if (mode==='camera' && !manualLocked) {
      offsetX=T.MathUtils.clamp(grab.offsetX+dx*(camera.right-camera.left)/containerW,-2.25,2.25);
      offsetZ=T.MathUtils.clamp(grab.offsetZ+dy*(camera.top-camera.bottom)/containerH*1.52,-2.6,2.65);
      rig.position.set(offsetX,0,offsetZ-.11);
    } else if (mode==='preview') {
      orbitYaw=(grab.yaw-dx*.010)%(Math.PI*2);
      orbitPitch=T.MathUtils.clamp(grab.pitch+dy*.006,.13,1.35);
      pitchChanged=true;
      positionCamera();
      canvas.style.cursor='grabbing';
    }
  });

  function release(event) {
    pointers.delete(event.pointerId);
    if (pointers.size<2) pinch=null;
    if (grab?.pointer!==event.pointerId) return;
    const tapped=event.type==='pointerup' && !grab.moved;
    grab=null;
    if (tapped && (mode==='preview' || (mode==='camera' && manualLocked))) {
      pointerRay(event);
      rayClick();
    }
    canvas.style.cursor='grab';
  }

  canvas.addEventListener('pointerup',release);
  canvas.addEventListener('pointercancel',release);
  canvas.addEventListener('lostpointercapture',release);
  canvas.addEventListener('wheel',event=>{
    if (mode!=='preview') return;
    event.preventDefault();
    updateZoom(viewZoom*Math.exp(-T.MathUtils.clamp(event.deltaY,-150,150)*.0028));
  },{passive:false});

  function selectXR(event) {
    const frame=event.frame;
    if (!xrPlaced) {
      if (!positionHit) return;
      const placed=positionHit;
      const token=xrRevision;
      const pose=placed.getPose(localSpace);
      if (!pose) return;
      const viewer=frame.getViewerPose(localSpace)?.transform.position;
      rig.position.set(pose.transform.position.x,pose.transform.position.y,pose.transform.position.z);
      placedYaw=viewer ? Math.atan2(viewer.x-rig.position.x,viewer.z-rig.position.z) : 0;
      rig.rotation.set(0,placedYaw,0);
      rig.visible=true;
      reticle.visible=false;
      xrPlaced=true;
      if (placed.createAnchor) placed.createAnchor().then(value=>{
        if (!session || xrRevision!==token) value.delete();
        else anchor=value;
      }).catch(()=>{});
      onPlace(true);
      return;
    }
    const pose=frame.getPose(event.inputSource.targetRaySpace,localSpace);
    if (!pose) return;
    const q=pose.transform.orientation;
    const direction=new T.Vector3(0,0,-1).applyQuaternion(new T.Quaternion(q.x,q.y,q.z,q.w));
    const origin=pose.transform.position;
    pointing.set(new T.Vector3(origin.x,origin.y,origin.z),direction);
    rayClick();
  }

  function render(time,frame) {
    if (mode==='xr' && frame && localSpace) {
      if (!xrPlaced && hitSource) {
        positionHit=null;
        reticle.visible=false;
        for (const hit of frame.getHitTestResults(hitSource)) {
          const pose=hit.getPose(localSpace);
          if (!pose || pose.transform.matrix[5]<.72) continue;
          positionHit=hit;
          reticle.position.set(pose.transform.position.x,pose.transform.position.y+.004,pose.transform.position.z);
          reticle.visible=true;
          break;
        }
      } else if (anchor) {
        const pose=frame.getPose(anchor.anchorSpace,localSpace);
        if (pose) rig.position.set(pose.transform.position.x,pose.transform.position.y,pose.transform.position.z);
      }
    }
    renderer.render(scene,camera);
  }
  renderer.setAnimationLoop(render);
  setPreview('preview');

  return {
    setPreview,
    lockPlacement(){ manualLocked=true;onPlace(false); },
    size(value){ userScale=(mode==='camera'?.88:1)*value;rig.scale.setScalar(userScale); },
    zoom(factor){ if (mode==='preview') updateZoom(viewZoom*factor); },
    pattern(pattern,step=-1){
      boards.forEach((row,voice)=>row.forEach((item,i)=>{
        const enabled=pattern[voice][i];
        item.material.color.set(enabled ? (voice===0?colours.silver:colours.green) : '#101414');
        item.material.emissive.set(i===step ? '#b1ff62' : enabled&&voice===1?'#3f861f':'#080a0a');
        item.material.emissiveIntensity=i===step?1.12:enabled?.50:0;
      }));
    },
    flash(note,bank=0){
      const key=piano[bank]?.[note];
      if (!key) return;
      key.mesh.position.y=key.base-.016;
      key.material.emissive.set('#4e8e43');
      clearTimeout(key.timer);
      key.timer=setTimeout(()=>{
        key.mesh.position.y=key.base;
        key.material.emissive.set('#000000');
      },160);
    },
    effect(name,value){ knobs[name].rotation.y=(value-.5)*Math.PI*1.55; },
    scope(data,now){ scope.draw(data,now); },
    controls({voice,auto,muted,running,waves}) {
      const flags={bass:voice===0,lead:voice===1,auto,muteBass:muted[0],muteLead:muted[1]};
      for (const [id,item] of Object.entries(pads)) {
        const on=Boolean(flags[id]);
        item.material.color.set(on?'#4b6860':'#181d1e');
        item.ledMaterial.emissive.set(on?'#9cf755':'#000000');
        item.ledMaterial.emissiveIntensity=on?.8:0;
      }
      waveLeds.forEach((row,v)=>row.forEach((light,i)=>{
        light.emissive.set(waves[v]===i?'#86ff53':'#000000');
        light.emissiveIntensity=waves[v]===i?1.1:0;
      }));
      lever.rotation.x=running?.38:-.37;
    },
    async startXR(xrSession,onEnd){
      session=xrSession;
      xrRevision++;
      xrPlaced=false;
      positionHit=null;
      mode='xr';
      shadow.material.color.set('#ffffff');
      rig.visible=false;
      rig.scale.setScalar(.43);
      xrSession.addEventListener('end',()=>{
        xrRevision++;
        hitSource?.cancel();
        anchor?.delete();
        anchor=null;
        hitSource=null;
        localSpace=null;
        positionHit=null;
        session=null;
        setPreview('preview');
        onEnd();
      },{once:true});
      xrSession.addEventListener('select',selectXR);
      const viewer=await xrSession.requestReferenceSpace('viewer');
      hitSource=await xrSession.requestHitTestSource({space:viewer});
      await renderer.xr.setSession(xrSession);
      localSpace=renderer.xr.getReferenceSpace();
    },
  };
}
