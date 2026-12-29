import * as THREE from './vendor/three.module.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';

const colours = { cream: '#b6c0c5', dark: '#131718', silver: '#aebbc0', green: '#93ff55' };
const whiteNotes = [0, 2, 4, 5, 7, 9, 11, 12];
const blackNotes = [
  [1, 0],
  [3, 1],
  [6, 3],
  [8, 4],
  [10, 5]
];
const createMaterial = (color, roughness = 0.55, metalness = 0.1) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });
function wornMetal(color, roughness = 0.45, metalness = 0.6, seed = 217) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  g.fillStyle = color;
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const x = next() * 256,
      y = next() * 256;
    g.fillStyle = i % 3 ? 'rgba(26,35,27,.07)' : 'rgba(239,231,207,.12)';
    g.fillRect(x, y, 1 + next() * 3, 1 + next());
  }
  for (let i = 0; i < 150; i++) {
    const x = next() * 256,
      y = next() * 256;
    g.strokeStyle = i % 2 ? 'rgba(230,232,218,.11)' : 'rgba(25,34,29,.16)';
    g.lineWidth = 0.2 + next() * 0.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 2 + next() * 25, y + (next() - 0.5) * 2);
    g.stroke();
  }
  for (let i = 0; i < 25; i++) {
    const x = next() * 256,
      y = next() * 256,
      r = 2 + next() * 12;
    const rad = g.createRadialGradient(x, y, 0, x, y, r);
    rad.addColorStop(0, 'rgba(87,77,51,.12)');
    rad.addColorStop(1, 'rgba(87,77,51,0)');
    g.fillStyle = rad;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.0018, roughness, metalness });
}
const hardware = {
  case: createMaterial('#14191b', 0.58, 0.53),
  plate: createMaterial('#939da2', 0.34, 0.83),
  screw: createMaterial('#b9c3c5', 0.34, 0.88),
  rubber: createMaterial('#151719', 0.82, 0.02),
  cable: createMaterial('#242828', 0.75, 0.11)
};
const createBox = (x, y, z, material) => new THREE.Mesh(new THREE.BoxGeometry(x, y, z), material);
const createTube = (points, r, material) =>
  new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(points.map((x) => new THREE.Vector3(...x))),
      28,
      r,
      7,
      false
    ),
    material
  );
const createCylinder = (a, b, h, material, sides = 22) =>
  new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, sides), material);
// Turned hardware has a shoulder, a chamfer, and an inset center instead of a
// single straight-sided cylinder. Dimensions match the original hit targets.
const turned = (profile, material, sides = 48) =>
  new THREE.Mesh(
    new THREE.LatheGeometry(
      profile.map(([r, y]) => new THREE.Vector2(r, y)),
      sides
    ),
    material
  );
function roundCap(r, h, material) {
  const b = h / 2,
    bevel = Math.min(h * 0.2, 0.004),
    shoulder = Math.min(h * 0.42, 0.01);
  return turned(
    [
      [0, -b],
      [r * 0.89, -b],
      [r, -b + bevel],
      [r, -b + shoulder],
      [r * 0.88, b - bevel],
      [r * 0.8, b],
      [0, b]
    ],
    material
  );
}
function stampedBox(w, h, d, material) {
  return new THREE.Mesh(keyShape(w - 0.006, d - 0.006, h - 0.008), material);
}

function keyPatina(dark, seed, wear = null) {
  const panel = document.createElement('canvas');
  panel.width = 128;
  panel.height = 384;
  const g = panel.getContext('2d');
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Worn phenolic/ABS key surfaces: dust accumulates at the sides and hinge,
  // the finger contact path is polished, not covered in random speckles.
  const bg = g.createLinearGradient(0, 0, 0, 384);
  bg.addColorStop(0, dark ? '#303334' : '#acb7bd');
  bg.addColorStop(0.24, dark ? '#222729' : '#c3cbd1');
  bg.addColorStop(0.72, dark ? '#2d3233' : '#d7e0e5');
  bg.addColorStop(1, dark ? '#272c2e' : '#bbc7ce');
  g.fillStyle = bg;
  g.fillRect(0, 0, 128, 384);
  if (wear) {
    g.save();
    g.globalAlpha = dark ? 0.24 : 0.19;
    g.globalCompositeOperation = 'multiply';
    g.filter = 'grayscale(100%) contrast(115%) brightness(140%)';
    const sx = Math.floor(next() * 690),
      sy = Math.floor(next() * 575);
    g.drawImage(wear, sx, sy, 235, 425, 0, 0, 128, 384);
    g.restore();
  }
  for (const edge of [0, 128]) {
    const grad = g.createLinearGradient(edge, 0, edge === 0 ? 19 : 109, 0);
    grad.addColorStop(0, dark ? 'rgba(6,9,10,.64)' : 'rgba(65,75,84,.32)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(edge === 0 ? 0 : 109, 0, 19, 384);
  }
  for (let i = 0; i < 30; i++) {
    const x = next() * 128,
      y = next() * 384;
    g.strokeStyle = i % 4 ? (dark ? 'rgba(128,140,132,.12)' : 'rgba(58,71,79,.09)') : 'rgba(224,235,243,.22)';
    g.lineWidth = 0.25 + next() * 0.35;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (next() - 0.5) * 8, y + next() * 26);
    g.stroke();
  }
  const map = new THREE.CanvasTexture(panel);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function keyShape(width, depth, height) {
  const x = width / 2,
    z = depth / 2,
    r = Math.min(0.011, x * 0.62, z * 0.62);
  const shape = new THREE.Shape();
  shape.moveTo(-x + r, -z);
  shape.lineTo(x - r, -z);
  shape.quadraticCurveTo(x, -z, x, -z + r);
  shape.lineTo(x, z - r);
  shape.quadraticCurveTo(x, z, x - r, z);
  shape.lineTo(-x + r, z);
  shape.quadraticCurveTo(-x, z, -x, z - r);
  shape.lineTo(-x, -z + r);
  shape.quadraticCurveTo(-x, -z, -x + r, -z);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    curveSegments: 5,
    bevelSize: 0.003,
    bevelThickness: 0.004
  });
  geom.rotateX(-Math.PI / 2);
  geom.translate(0, -height / 2, 0);
  const position = geom.getAttribute('position');
  const uv = geom.getAttribute('uv');
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, position.getX(i) / width + 0.5, position.getZ(i) / depth + 0.5);
  return geom;
}

function pianoKeyGeometry(pitch, depth, note, black) {
  const width = black ? pitch * 0.49 : pitch - 0.012,
    d = black ? depth * 0.53 : depth - 0.055,
    height = black ? 0.06 : 0.041;
  const x = width / 2,
    z = d / 2;
  const leftNotch = !black && [2, 4, 7, 9, 11].includes(note);
  const rightNotch = !black && [0, 2, 5, 7, 9].includes(note);
  const notch = pitch * 0.24,
    cut = depth * 0.11 - 0.011;
  const outline = black
    ? [
        [-x, -z],
        [x, -z],
        [x * 0.86, z],
        [-x * 0.86, z]
      ]
    : [
        [-x + (leftNotch ? notch : 0), -z],
        [x - (rightNotch ? notch : 0), -z],
        ...(rightNotch
          ? [
              [x - notch, cut],
              [x, cut]
            ]
          : []),
        [x, z],
        [-x, z],
        ...(leftNotch
          ? [
              [-x, cut],
              [-x + notch, cut]
            ]
          : [])
      ];
  const sh = new THREE.Shape();
  outline.forEach(([px, pz], i) => (i ? sh.lineTo(px, -pz) : sh.moveTo(px, -pz)));
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: height,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: black ? 0.0025 : 0.0022,
    bevelThickness: 0.003,
    curveSegments: 2
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -height / 2, 0);
  const p = geo.attributes.position,
    uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const zz = p.getZ(i),
      yy = p.getY(i);
    if (black && yy > 0) p.setY(i, yy - (zz / z + 1) * 0.0042);
    uv.setXY(i, p.getX(i) / width + 0.5, zz / d + 0.5);
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function contactShadow() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const g = canvas.getContext('2d');
  g.translate(128, 64);
  g.scale(1, 0.3);
  const gradient = g.createRadialGradient(0, 0, 9, 0, 0, 118);
  gradient.addColorStop(0, 'rgba(20,25,32,.37)');
  gradient.addColorStop(0.58, 'rgba(20,25,32,.23)');
  gradient.addColorStop(1, 'rgba(20,25,32,0)');
  g.fillStyle = gradient;
  g.fillRect(-128, -214, 256, 428);
  const map = new THREE.CanvasTexture(canvas);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(5.25, 2.9),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.008;
  return mesh;
}

const marks = {
  transport: [
    [
      [-0.35, -0.65],
      [0.63, 0],
      [-0.35, 0.65],
      [-0.35, -0.65]
    ]
  ],
  bass: [
    [
      [-0.74, 0.44],
      [-0.34, 0.44],
      [-0.34, 0.07],
      [0.08, 0.07],
      [0.08, -0.32],
      [0.67, -0.32]
    ]
  ],
  lead: [
    [
      [-0.77, 0.23],
      [-0.51, 0.23],
      [-0.21, -0.51],
      [0.08, 0.44],
      [0.36, -0.62],
      [0.74, -0.62]
    ]
  ],
  auto: [
    [
      [-0.68, 0],
      [-0.41, -0.43],
      [0.38, -0.43],
      [0.68, 0],
      [0.38, 0.43],
      [-0.41, 0.43],
      [-0.68, 0]
    ],
    [
      [-0.57, -0.61],
      [-0.38, -0.43],
      [-0.61, -0.27]
    ]
  ],
  vary: [
    [
      [-0.69, -0.38],
      [-0.35, -0.38],
      [0.26, 0.41],
      [0.67, 0.41]
    ],
    [
      [0.44, 0.19],
      [0.67, 0.41],
      [0.44, 0.62]
    ],
    [
      [-0.69, 0.41],
      [-0.35, 0.41],
      [0.26, -0.38],
      [0.67, -0.38]
    ],
    [
      [0.43, -0.6],
      [0.67, -0.38],
      [0.43, -0.15]
    ]
  ],
  octaveDown: [
    [
      [-0.62, 0],
      [0.62, 0]
    ],
    [
      [-0.37, 0.27],
      [0, 0.66],
      [0.37, 0.27]
    ]
  ],
  octaveUp: [
    [
      [-0.62, 0],
      [0.62, 0]
    ],
    [
      [0, -0.6],
      [0, 0.6]
    ],
    [
      [-0.35, -0.24],
      [0, -0.65],
      [0.35, -0.24]
    ]
  ],
  muteBass: [
    [
      [-0.64, 0.42],
      [-0.28, 0.42],
      [-0.28, 0],
      [0.04, 0],
      [0.04, -0.43],
      [0.64, -0.43]
    ],
    [
      [-0.48, -0.58],
      [0.49, 0.6]
    ]
  ],
  muteLead: [
    [
      [-0.68, 0.22],
      [-0.47, 0.22],
      [-0.14, -0.47],
      [0.1, 0.47],
      [0.36, -0.49],
      [0.68, -0.49]
    ],
    [
      [-0.45, -0.58],
      [0.41, 0.57]
    ]
  ],
  filter: [
    [
      [-0.65, -0.42],
      [0.67, -0.42],
      [0.13, 0.14],
      [0.13, 0.61],
      [-0.13, 0.46],
      [-0.13, 0.14],
      [-0.65, -0.42]
    ]
  ],
  delay: [
    [
      [-0.47, -0.25],
      [-0.47, 0.25]
    ],
    [
      [0, -0.53],
      [0, 0.53]
    ],
    [
      [0.48, -0.26],
      [0.48, 0.26]
    ]
  ],
  dirt: [
    [
      [-0.72, 0.44],
      [-0.32, 0.44],
      [-0.32, -0.48],
      [0.19, -0.48],
      [0.19, 0.25],
      [0.69, 0.25]
    ]
  ],
  tempo: [
    [
      [-0.61, 0.51],
      [0, -0.56],
      [0.61, 0.51],
      [-0.61, 0.51]
    ],
    [
      [0, 0.2],
      [0.29, -0.45]
    ]
  ],
  waveBass: [
    [
      [-0.7, 0.45],
      [-0.44, 0.41],
      [-0.1, -0.61],
      [0.12, 0.46],
      [0.42, 0.42],
      [0.7, 0.29]
    ]
  ],
  waveLead: [
    [
      [-0.7, 0.19],
      [-0.45, -0.45],
      [-0.2, 0.59],
      [0.07, -0.6],
      [0.37, 0.46],
      [0.7, -0.19]
    ]
  ]
};

function stamp(mark, width = 0.15, height = 0.049) {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 92;
  const g = canvas.getContext('2d');
  g.fillStyle = '#111719';
  g.fillRect(0, 0, 192, 92);
  g.strokeStyle = '#4b595c';
  g.strokeRect(3, 3, 186, 86);
  g.strokeStyle = '#e2eee9';
  g.lineWidth = 7;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  for (const stroke of marks[mark]) {
    g.beginPath();
    stroke.forEach(([x, y], i) => {
      if (i === 0) g.moveTo(96 + x * 62, 46 + y * 38);
      else g.lineTo(96 + x * 62, 46 + y * 38);
    });
    g.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({ map: texture, color: '#c4c9c4', roughness: 0.8, metalness: 0.06 })
  );
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

function textPlate(width, height, text, ink = '#dcf0d7', background = '#18201e') {
  const panel = document.createElement('canvas');
  panel.width = 192;
  panel.height = 96;
  const g = panel.getContext('2d');
  const texture = new THREE.CanvasTexture(panel);
  texture.colorSpace = THREE.SRGBColorSpace;
  const finish = new THREE.MeshStandardMaterial({
    map: texture,
    color: '#c6cbc5',
    roughness: 0.73,
    metalness: 0.08,
    transparent: background === null,
    depthWrite: background !== null
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), finish);
  mesh.rotation.x = -Math.PI / 2;
  let previous;
  const change = (value) => {
    if (value === previous) return;
    previous = value;
    g.clearRect(0, 0, 192, 96);
    if (background) {
      g.fillStyle = background;
      g.fillRect(0, 0, 192, 96);
    }
    g.font = '600 ' + (String(value).length > 5 ? 36 : 55) + 'px Arial';
    g.fillStyle = ink;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(value, 96, 49, 180);
    texture.needsUpdate = true;
  };
  change(text);
  return { mesh, change };
}

function workshopLight(renderer) {
  const panel = document.createElement('canvas');
  panel.width = 512;
  panel.height = 256;
  const g = panel.getContext('2d');
  g.fillStyle = '#292d30';
  g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#828f95';
  g.fillRect(0, 16, 512, 39);
  g.fillStyle = '#f8feff';
  g.fillRect(76, 51, 134, 41);
  g.fillRect(289, 56, 49, 71);
  g.fillStyle = '#a1bcc2';
  g.fillRect(390, 104, 75, 27);
  g.fillStyle = '#91a1ac';
  g.fillRect(8, 104, 36, 31);
  const texture = new THREE.CanvasTexture(panel);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromEquirectangular(texture);
  pmrem.dispose();
  texture.dispose();
  return target.texture;
}

function castMetal(source) {
  const original = source.map;
  const panel = document.createElement('canvas');
  panel.width = original.image.width;
  panel.height = original.image.height;
  const g = panel.getContext('2d');
  g.filter = 'grayscale(100%) contrast(122%) brightness(121%)';
  g.drawImage(original.image, 0, 0);
  g.filter = 'none';
  let noise = 71;
  const next = () => {
    noise = (Math.imul(noise, 1664525) + 1013904223) >>> 0;
    return noise / 4294967296;
  };
  for (let i = 0; i < 925; i++) {
    const x = next() * panel.width;
    const y = next() * panel.height;
    const length = 1.5 + next() * 16;
    g.strokeStyle = i % 4 ? 'rgba(26,35,39,.2)' : 'rgba(221,233,238,.36)';
    g.lineWidth = next() * 0.85 + 0.18;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + length, y + length * (next() * 0.42 - 0.24));
    g.stroke();
  }
  const map = new THREE.CanvasTexture(panel);
  map.flipY = original.flipY;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const material = source.clone();
  material.map = map;
  material.color.set('#c5d2d7');
  material.metalness = 0.64;
  material.metalnessMap = null;
  material.roughness = 0.84;
  material.envMapIntensity = 1.24;
  return material;
}

function oscilloscope() {
  const face = document.createElement('canvas');
  face.width = 384;
  face.height = 128;
  const g = face.getContext('2d');
  const texture = new THREE.CanvasTexture(face);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.6, 0.19),
    new THREE.MeshBasicMaterial({ map: texture, toneMapped: false })
  );
  mesh.rotation.x = -Math.PI / 2;
  let at = 0;
  let wasSilent = false;

  function draw(data, now) {
    if (now - at < 33) return;
    at = now;
    const silent = !data;
    if (silent && wasSilent) return;
    wasSilent = silent;
    g.fillStyle = '#09120d';
    g.fillRect(0, 0, 384, 128);
    g.strokeStyle = '#183124';
    g.lineWidth = 1;
    g.beginPath();
    for (let x = 15; x < 384; x += 24) {
      g.moveTo(x, 0);
      g.lineTo(x, 128);
    }
    for (let y = 8; y < 128; y += 16) {
      g.moveTo(0, y);
      g.lineTo(384, y);
    }
    g.stroke();
    g.strokeStyle = '#243f2b';
    g.strokeRect(5, 5, 374, 118);
    const activeBar = mesh.userData.playingBar;
    if (activeBar === 0 || activeBar === 1) {
      g.fillStyle = '#9cf184';
      g.font = '12px monospace';
      g.fillText(activeBar ? 'B' : 'A', 282, 19);
    }
    g.beginPath();
    g.moveTo(276, 8);
    g.lineTo(276, 120);
    g.stroke();

    for (let voice = 0; voice < 3; voice++) {
      const row = data?.[voice];
      const y = 22 + voice * 40;
      let start = 0;
      if (row) {
        while (start < row.length / 3 && !(row[start] < 0 && row[start + 1] >= 0)) start++;
        if (start >= row.length / 3) start = 0;
      }
      g.strokeStyle = ['#a6d78e', '#76bfb2', '#a9c8dd'][voice];
      g.shadowColor = g.strokeStyle;
      g.shadowBlur = 3;
      g.lineWidth = 1.5;
      g.fillStyle = g.strokeStyle;
      g.font = '10px monospace';
      g.fillText(['01', '02', '03'][voice], 8, y - 7);
      g.beginPath();
      for (let x = 10; x < 266; x++) {
        const sample = row?.[start + Math.floor((x - 10) * 1.6)] ?? 0;
        const yy = y - Math.max(-15, Math.min(15, sample * 100));
        if (x === 10) g.moveTo(x, yy);
        else g.lineTo(x, yy);
      }
      g.stroke();
    }
    g.strokeStyle = '#8adc77';
    g.lineWidth = 1.3;
    g.shadowBlur = 6;
    g.beginPath();
    for (let i = 0; i < 352; i += 3) {
      const a = data?.[0][i] ?? 0;
      const b = data?.[1][i + 31] ?? 0;
      const x = 329 + Math.max(-45, Math.min(45, (a + b * 0.41) * 204));
      const y = 64 + Math.max(-50, Math.min(50, (b - a * 0.3) * 212));
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    g.shadowBlur = 0;
    texture.needsUpdate = true;
  }
  draw(null, 100);
  return { mesh, draw };
}

// Scene, camera, physical controls and interaction.
export async function makeStage(host, onAction, onPlace, onHover = () => {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setClearColor(0, 0);
  {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local');

  const scene = new THREE.Scene();
  scene.environment = workshopLight(renderer);
  let refinedResources = null,
    agedSurface = null;

  {
    try {
      const names = ['moss_01', 'weed_plant_02'];
      const loader = new GLTFLoader(),
        textureLoader = new THREE.TextureLoader();
      const [models, masks] = await Promise.all([
        Promise.all(
          names.map((n) =>
            loader.loadAsync(new URL('./assets/' + n + '/' + n + '_1k.gltf', import.meta.url).href)
          )
        ),
        Promise.all(
          names.map((n) =>
            textureLoader.loadAsync(new URL('./assets/' + n + '/alpha.png', import.meta.url).href)
          )
        )
      ]);
      refinedResources = models.map((m, i) => {
        masks[i].flipY = false;
        masks[i].colorSpace = THREE.NoColorSpace;
        masks[i].anisotropy = 4;
        return m.scene.children
          .filter((node) => node.isMesh)
          .map((node) => {
            const material = node.material.clone();
            material.alphaMap = masks[i];
            material.alphaTest = 0.42;
            material.transparent = false;
            material.side = THREE.DoubleSide;
            material.roughness = 0.74;
            material.envMapIntensity = 0.8;
            return { geometry: node.geometry, material };
          });
      });
    } catch (error) {
      console.warn('Refined foliage unavailable', error);
    }
  }
  {
    try {
      const loader = new THREE.TextureLoader();
      const [diff, nor, rough] = await Promise.all(
        ['diff', 'nor_gl', 'rough'].map((n) =>
          loader.loadAsync(new URL('./assets/aged_metal/' + n + '.jpg', import.meta.url).href)
        )
      );
      diff.colorSpace = THREE.SRGBColorSpace;
      const c = document.createElement('canvas');
      c.width = c.height = 1024;
      const ctx = c.getContext('2d');
      ctx.filter = 'grayscale(100%) contrast(110%) brightness(146%)';
      ctx.drawImage(diff.image, 0, 0, 1024, 1024);
      const neutral = new THREE.CanvasTexture(c);
      neutral.colorSpace = THREE.SRGBColorSpace;
      for (const m of [neutral, nor, rough]) {
        m.wrapS = m.wrapT = THREE.RepeatWrapping;
        m.anisotropy = 8;
      }
      agedSurface = { diff, neutral, nor, rough };
    } catch (error) {
      console.warn('Scanned metal unavailable', error);
    }
  }
  const metalMapCache = new Map();
  function actualMetal(tint, roughness = 0.54, metalness = 0.7, seed = 1) {
    if (!agedSurface) return wornMetal(tint, roughness, metalness, seed);
    const variant = Math.abs(seed) % 4;
    if (!metalMapCache.has(variant))
      metalMapCache.set(
        variant,
        [agedSurface.neutral, agedSurface.nor, agedSurface.rough].map((src) => {
          const tex = src.clone();
          tex.offset.set(variant * 0.13, variant * 0.11);
          tex.repeat.set(0.46, 0.46);
          tex.needsUpdate = true;
          return tex;
        })
      );
    const maps = metalMapCache.get(variant);
    return new THREE.MeshStandardMaterial({
      color: tint,
      map: maps[0],
      normalMap: maps[1],
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughnessMap: maps[2],
      roughness,
      metalness,
      envMapIntensity: 0.85
    });
  }
  const camera = new THREE.OrthographicCamera(-3, 3, 2, -2, 0.05, 30);
  camera.position.set(0.12, 3.8, 5.25);
  camera.lookAt(0, 0.62, 0);
  const glow = new THREE.HemisphereLight('#f1f5ff', '#454b53', 1.3);
  const keyLight = new THREE.DirectionalLight('#f6fbff', 2.72);
  keyLight.position.set(-2.9, 6.1, 3.7);
  {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -3.6;
    keyLight.shadow.camera.right = 3.6;
    keyLight.shadow.camera.top = 3;
    keyLight.shadow.camera.bottom = -3;
    keyLight.shadow.camera.near = 0.1;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.bias = -0.00015;
    keyLight.shadow.normalBias = 0.006;
    keyLight.shadow.radius = 3;
    keyLight.shadow.blurSamples = 12;
  }
  const cool = new THREE.DirectionalLight('#c4deff', 1.06);
  cool.position.set(3.2, 3.1, -3.7);
  scene.add(glow, keyLight, cool);

  let asset;
  try {
    asset = await new GLTFLoader().loadAsync(
      new URL('./assets/dead_tree_trunk_02_1k.gltf', import.meta.url).href
    );
  } catch (error) {
    renderer.dispose();
    throw error;
  }
  asset.scene.traverse((node) => {
    if (!node.isMesh || !node.material.map) return;
    node.material = castMetal(node.material);
  });
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);

  const rig = new THREE.Group();
  scene.add(rig);
  const base = new THREE.Group();
  rig.add(base);
  base.add(asset.scene);
  asset.scene.updateMatrixWorld(true);
  const surfacePicker = new THREE.Raycaster();
  const up = new THREE.Vector3(0, -1, 0);
  const heightAt = (x, z, fallback = 0.44) => {
    surfacePicker.set(new THREE.Vector3(x, 3, z), up);
    return surfacePicker.intersectObject(asset.scene, true)[0]?.point.y ?? fallback;
  };
  const playable = [];
  const boards = [[], []];
  const piano = [[], []];
  const knobs = {};
  const knobValues = {};
  const pitchValues = [Array(8).fill(0), Array(8).fill(0)];
  const randomValues = [0.5, 0.5];
  const randomLabels = [];
  let barLabel = null,
    editBar = 0,
    bedLamp = null,
    bedFileFace = null;
  const pads = {};
  const waveLeds = [];
  const attach = (mesh, action) => {
    mesh.userData.action = action;
    playable.push(mesh);
  };

  // Real scanned leaf surfaces (including the normal, roughness and silhouette maps)
  // curved into small individual shoots attached to the moving hardware.
  const sproutStems = ['#364b24', '#536838', '#43572f', '#4b5e31'].map((c) => createMaterial(c, 0.87, 0));
  const leafMaterial = refinedResources?.[1]?.[0]?.material.clone();
  if (leafMaterial) {
    leafMaterial.color.set('#a0b58a');
    leafMaterial.roughness = 0.83;
    leafMaterial.metalness = 0;
    leafMaterial.envMapIntensity = 0.32;
    leafMaterial.alphaTest = 0.38;
  }
  const leafAtlas = [
    [230, 0, 852, 304],
    [132, 491, 862, 804],
    [262, 306, 762, 470],
    [343, 770, 1023, 1024]
  ];
  const soilMat = createMaterial('#383b2d', 0.94, 0);
  const collarGeo = new THREE.IcosahedronGeometry(1, 1);
  function seedling(parent, x, y, z, height, seed, count = 2) {
    if (!leafMaterial) return;
    const r = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const clump = new THREE.Group();
    clump.position.set(x, y, z);
    parent.add(clump);
    const collar = new THREE.Mesh(collarGeo, soilMat);
    collar.scale.set(0.008 + count * 0.002, 0.0028, 0.006 + count * 0.002);
    clump.add(collar);
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2,
        h = height * (0.49 + r() * 0.46),
        dx = Math.cos(a) * (0.01 + r() * 0.028),
        dz = Math.sin(a) * (0.01 + r() * 0.025);
      const ox = (r() - 0.5) * 0.021,
        oz = (r() - 0.5) * 0.018,
        end = [ox + dx, h, oz + dz];
      clump.add(
        createTube(
          [
            [ox, -0.002, oz],
            [ox + dx * 0.17, h * 0.35, oz + dz * 0.21],
            [ox + dx * 0.61, h * 0.75, oz + dz * 0.64],
            end
          ],
          0.00115 + r() * 0.0006,
          sproutStems[i % 4]
        )
      );
      const angle = r() * Math.PI * 2,
        leaves = r() > 0.71 ? 3 : 2;
      for (let j = 0; j < leaves; j++) {
        const theta = angle + j * ((Math.PI * 2) / leaves) + (r() - 0.5) * 0.65,
          L = h * (0.47 + r() * 0.26),
          W = L * (0.34 + r() * 0.13),
          lift = (r() - 0.28) * 0.55;
        const [u0, v0, u1, v1] = leafAtlas[Math.floor(r() * leafAtlas.length)],
          vertices = [],
          indices = [],
          uv = [];
        for (let row = 0; row <= 9; row++) {
          const t = row / 9;
          for (let col = 0; col <= 5; col++) {
            const k = (col - 2.5) / 2.5,
              u = L * t,
              v = k * W;
            const dy = L * (lift * t + 0.19 * Math.sin(Math.PI * t) - 0.19 * t * t) - Math.abs(k) * W * 0.24;
            vertices.push(
              end[0] + Math.cos(theta) * u - Math.sin(theta) * v,
              end[1] + dy,
              end[2] + Math.sin(theta) * u + Math.cos(theta) * v
            );
            uv.push(THREE.MathUtils.lerp(u1, u0, t) / 1024, THREE.MathUtils.lerp(v0, v1, col / 5) / 1024);
            if (row < 9 && col < 5) {
              const n = row * 6 + col;
              indices.push(n, n + 6, n + 1, n + 1, n + 6, n + 7);
            }
          }
        }
        const geom = new THREE.BufferGeometry();
        geom.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
        geom.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        geom.setIndex(indices);
        geom.computeVertexNormals();
        const leaf = new THREE.Mesh(geom, leafMaterial);
        clump.add(leaf);
      }
    }
    const set = refinedResources[0],
      v = set[seed % set.length];
    if (v) {
      const tuft = new THREE.Mesh(v.geometry, v.material);
      tuft.scale.setScalar(0.85 + count * 0.19);
      tuft.rotation.y = r() * 6.28;
      clump.add(tuft);
    }
  }

  const patina = {
    white: Array.from({ length: 6 }, (_, i) => keyPatina(false, 77 + i * 61, agedSurface?.diff.image)),
    black: Array.from({ length: 4 }, (_, i) => keyPatina(true, 127 + i * 93, agedSurface?.diff.image))
  };
  const frameMetal = actualMetal('#a0adb5', 0.52, 0.62, 318);
  const darkFrame = actualMetal('#303a43', 0.64, 0.72, 179);
  const copper = createMaterial('#8c9da9', 0.64, 0.72);
  for (const [bank, x, y, z, width, depth] of [
    [0, -0.22, 0.479, 0.432, 1.52, 0.4],
    [1, 1.25, 0.53, 0.469, 1.21, 0.357]
  ]) {
    const keyboard = new THREE.Group();
    keyboard.position.set(x, y, z);
    base.add(keyboard);
    const chassis = stampedBox(width, 0.086, depth, darkFrame);
    chassis.position.y = -0.034;
    keyboard.add(chassis);
    const mount = stampedBox(width - 0.021, 0.025, depth - 0.023, frameMetal);
    mount.position.set(0, 0.012, -0.003);
    keyboard.add(mount);
    const backRail = createBox(width - 0.038, 0.022, 0.035, copper);
    backRail.position.set(0, 0.031, -depth * 0.445);
    keyboard.add(backRail);
    seedling(keyboard, -width * 0.455, 0.042, -depth * 0.36, 0.145, 661 + bank * 13, 3);
    seedling(keyboard, width * 0.455, 0.041, -depth * 0.42, 0.1, 701 + bank * 13, 2);
    const pitch = (width - 0.045) / 8;
    const blackGeo = pianoKeyGeometry(pitch, depth, 1, true);
    {
      // A recessed key bed, thin front retaining lip, exposed metallic end cheeks.
      const bed = stampedBox(width - 0.03, 0.017, depth - 0.035, hardware.rubber);
      bed.position.set(0, 0.026, -0.002);
      keyboard.add(bed);
      const front = stampedBox(width - 0.016, 0.028, 0.015, frameMetal);
      front.position.set(0, -0.013, depth / 2 - 0.005);
      keyboard.add(front);
      for (const side of [-1, 1]) {
        const cheek = stampedBox(0.023, 0.055, depth - 0.02, frameMetal);
        cheek.position.set(side * (width / 2 - 0.011), 0.008, 0);
        keyboard.add(cheek);
        const seam = createBox(0.004, 0.045, depth - 0.034, hardware.rubber);
        seam.position.set(side * (width / 2 - 0.026), 0.019, 0);
        keyboard.add(seam);
      }
    }
    const createKey = (note, posX, baseY, z, black) => {
      const map = patina[black ? 'black' : 'white'][note % (black ? 4 : 6)];
      const surface = new THREE.MeshStandardMaterial({
        map,
        bumpMap: map,
        bumpScale: 0.00045,
        roughness: black ? 0.61 : 0.52,
        metalness: 0.015,
        color: black ? '#d1d8dd' : ['#c3cdd5', '#d0d8dd', '#b8c5ce', '#cfdae2'][note % 4],
        envMapIntensity: 0.48
      });
      const sideMaterial = surface.clone();
      {
        sideMaterial.color.multiplyScalar(black ? 0.74 : 0.82);
        sideMaterial.roughness = 0.71;
      }
      const geometry = black ? blackGeo : pianoKeyGeometry(pitch, depth, note, false);
      const mesh = new THREE.Mesh(geometry, [surface, sideMaterial]);
      mesh.position.set(posX, baseY, z);
      keyboard.add(mesh);
      attach(mesh, { kind: 'note', note, bank });
      piano[bank][note] = { mesh, base: baseY, material: surface };
      if (
        !black &&
        (([0, 5, 9, 12].includes(note) && bank === 0) || ([2, 7, 12].includes(note) && bank === 1))
      ) {
        seedling(
          mesh,
          ((note % 3) - 1) * pitch * 0.18,
          0.02,
          depth * 0.29,
          0.09 + (note % 3) * 0.022,
          427 + bank * 79 + note * 13,
          note === 5 ? 3 : 2
        );
      }
      if (black && ((bank === 0 && [3, 10].includes(note)) || (bank === 1 && note === 6)))
        seedling(mesh, 0, 0.032, -depth * 0.1, 0.067, 441 + bank * 29 + note * 11, 1);
    };
    whiteNotes.forEach((note, i) => createKey(note, (i - 3.5) * pitch, 0.04, 0.011, false));
    blackNotes.forEach(([note, i]) => createKey(note, (i - 3) * pitch, 0.08, -depth * 0.153, true));

    for (const side of [-1, 1]) {
      const px = side * (width / 2 - 0.021);
      const localX = x + side * (width / 2 - 0.08);
      const near = z - depth / 2;
      const footZ = near - 0.065;
      const realY = heightAt(localX, footZ, y - 0.13);
      const bracket = stampedBox(0.095, 0.027, 0.2, frameMetal);
      bracket.position.set(localX, Math.min(y - 0.025, realY + 0.021), footZ + 0.028);
      bracket.rotation.x = -0.11;
      base.add(bracket);
      base.add(
        createTube(
          [
            [localX, bracket.position.y, footZ - 0.046],
            [localX, bracket.position.y + 0.031, footZ + 0.034],
            [localX, y - 0.029, near + 0.053]
          ],
          0.021,
          hardware.plate
        )
      );
      for (const direction of [-1, 1]) {
        const screw = createCylinder(0.016, 0.016, 0.01, hardware.screw, 16);
        screw.position.set(px, 0.025, direction * (depth / 2 - 0.04));
        const notch = createBox(0.02, 0.002, 0.003, hardware.rubber);
        notch.position.copy(screw.position).add(new THREE.Vector3(0, 0.0055, 0));
        keyboard.add(screw, notch);
      }
    }
    const indicator = createCylinder(
      0.012,
      0.014,
      0.006,
      new THREE.MeshStandardMaterial({
        color: bank ? '#394f3b' : '#262d28',
        emissive: bank ? '#6def55' : '#325630',
        emissiveIntensity: bank ? 0.8 : 0.52
      }),
      12
    );
    indicator.position.set(-width * 0.39, 0.045, -depth * 0.449);
    keyboard.add(indicator);
    const shadowSeal = createBox(width - 0.083, 0.021, 0.017, hardware.rubber);
    shadowSeal.position.set(0, 0.017, depth * 0.462);
    keyboard.add(shadowSeal);
  }
  base.add(
    createTube(
      [
        [1.37, 0.51, 0.31],
        [1.44, 0.6, 0.23],
        [1.5, 0.64, 0.08],
        [1.53, 0.61, -0.065]
      ],
      0.012,
      hardware.cable
    )
  );

  const alloy = actualMetal('#acb8c2', 0.48, 0.69, 733);
  const blackAlloy = actualMetal('#3e4a53', 0.56, 0.64, 812);
  const collarFinish = actualMetal('#626e79', 0.66, 0.48, 991);
  const screwSlot = createMaterial('#202627', 0.76, 0.18);
  function littleScrew(group, x, y, z, size = 0.01, angle = 0) {
    const screw = roundCap(size, 0.009, alloy);
    screw.position.set(x, y, z);
    group.add(screw);
    const slit = createBox(size * 1.35, 0.0016, 0.002, screwSlot);
    slit.position.set(x, y + 0.005, z);
    slit.rotation.y = angle;
    group.add(slit);
  }
  {
    // Slender, irregular circuit substrates follow the actual scanned grain.
    // The switches are seated on something functional rather than dotted on top.
    const pcbMat = new THREE.MeshStandardMaterial({
      color: '#293e35',
      roughness: 0.8,
      metalness: 0.08,
      side: THREE.DoubleSide
    });
    // Two custom routed boards, developed as UV artwork so the copper
    // remains attached even where the scanned timber bends.
    function routedBoard(voice) {
      const c = document.createElement('canvas');
      c.width = 2048;
      c.height = 192;
      const g = c.getContext('2d');
      g.fillStyle = voice ? '#334d3c' : '#304637';
      g.fillRect(0, 0, c.width, c.height);
      if (agedSurface) {
        g.save();
        g.globalAlpha = 0.16;
        g.globalCompositeOperation = 'multiply';
        g.drawImage(agedSurface.neutral.image, 0, 0, 2048, 192);
        g.restore();
      }
      const trace = (pts, w = 2.8, color = '#839176') => {
        g.lineJoin = 'miter';
        g.lineCap = 'butt';
        g.strokeStyle = '#182e25';
        g.lineWidth = w + 2.5;
        g.beginPath();
        pts.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.stroke();
        g.strokeStyle = color;
        g.lineWidth = w;
        g.stroke();
      };
      const via = (x, y, r = 5.1) => {
        g.fillStyle = '#a9b5b9';
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#252c25';
        g.beginPath();
        g.arc(x, y, r * 0.42, 0, Math.PI * 2);
        g.fill();
      };
      const pad = (x, y, w = 9, h = 7) => {
        g.fillStyle = '#aab5ba';
        g.fillRect(x - w / 2, y - h / 2, w, h);
        g.fillStyle = '#535e51';
        g.fillRect(x - w / 2 + 1, y + h / 2 - 2, w - 2, 1);
      };
      g.strokeStyle = '#7d9279';
      g.lineWidth = 1.6;
      g.strokeRect(4, 4, c.width - 8, c.height - 8);
      // Parallel signal/ground rails extend between each switch circuit.
      for (let j = 0; j < 4; j++) {
        trace(
          [
            [14, 9 + j * 8],
            [2034, 9 + j * 8]
          ],
          j === 0 ? 4 : 2.5,
          j === 0 ? '#919f9b' : '#677d64'
        );
        trace(
          [
            [14, 183 - j * 8],
            [2034, 183 - j * 8]
          ],
          j === 0 ? 4 : 2.5,
          j === 0 ? '#919f9b' : '#677d64'
        );
      }
      for (let n = 0; n < 8; n++) {
        const x = ((0.14 + n * 0.173 - 0.055) / 1.365) * 2048,
          left = x - 90,
          right = x + 90;
        // Printed switch footprint, with 45-degree bends to the rails.
        g.strokeStyle = '#a6ae92';
        g.lineWidth = 1.6;
        g.beginPath();
        g.arc(x, 96, 88, 0, Math.PI * 2);
        g.stroke();
        for (const side of [-1, 1]) {
          const y = 96 + side * 47,
            rail = side < 0 ? 17 + (n % 3) * 8 : 175 - (n % 3) * 8;
          const px = x + 100;
          trace(
            [
              [x + 58, y],
              [x + 80, y],
              [px, y + side * 20],
              [px, rail]
            ],
            3.0,
            '#939c7f'
          );
          pad(x + 58, y, 10, 7);
          via(px, rail, 5);
          const lx = x - 105;
          trace(
            [
              [x - 60, y + side * 6],
              [x - 83, y + side * 6],
              [lx, y + side * 28],
              [lx, rail + side * 5]
            ],
            2.5,
            '#728c70'
          );
          via(lx, rail + side * 5, 4.7);
          const tx = x + 116;
          trace(
            [
              [tx, 96 + side * 5],
              [tx + 14, 96 + side * 19],
              [tx + 14, rail],
              [tx + 27, rail]
            ],
            2.6,
            '#8a9b9b'
          );
          via(tx + 27, rail, 4.5);
          pad(tx, 96 + side * 5, 8, 7);
        }
        // SMD resistor/capacitor footprints and silk-screened component IDs.
        const sx = x + 123;
        for (let j = 0; j < 3; j++) {
          const yy = 63 + j * 25;
          pad(sx - 8, yy, 7, 10);
          pad(sx + 8, yy, 7, 10);
          g.fillStyle = j % 2 ? '#a2aab0' : '#313a35';
          g.fillRect(sx - 5, yy - 5, 10, 10);
          g.strokeStyle = '#adb69d';
          g.lineWidth = 1;
          g.strokeRect(sx - 14, yy - 8, 28, 16);
        }
        g.fillStyle = '#b0bba0';
        g.font = '10px monospace';
        g.fillText('S' + (voice * 8 + n + 1).toString().padStart(2, '0'), left + 7, 49);
        g.font = '9px monospace';
        g.fillText('R' + (n + 1), sx - 13, 151);
      }
      // A few uneven dull scratches in the solder mask, not oversized glowing lines.
      let seed = 127 + voice * 57;
      for (let i = 0; i < 110; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const x = (seed / 4294967296) * 2048;
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const y = (seed / 4294967296) * 192;
        g.strokeStyle = i % 3 ? 'rgba(181,187,154,.09)' : 'rgba(18,30,22,.20)';
        g.lineWidth = 0.9;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + 2 + (i % 11), y + ((i % 3) - 1) * 2);
        g.stroke();
      }
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      return new THREE.MeshStandardMaterial({
        map,
        color: '#e1e4dc',
        roughness: 0.72,
        metalness: 0.12,
        side: THREE.DoubleSide
      });
    }
    const traceMat = actualMetal('#939590', 0.55, 0.76, 519);
    const solder = createMaterial('#a0a9a7', 0.38, 0.8),
      chipMat = createMaterial('#272d2c', 0.76, 0.04),
      ceramic = createMaterial('#777f68', 0.77, 0.04);
    for (let voice = 0; voice < 2; voice++) {
      const cz = voice ? 0.063 : -0.098,
        x0 = 0.055,
        x1 = 1.42,
        z0 = cz - 0.064,
        z1 = cz + 0.063;
      const vert = [],
        uv = [],
        tri = [],
        valid = [],
        nx = 48,
        nz = 7;
      for (let j = 0; j <= nz; j++)
        for (let i = 0; i <= nx; i++) {
          const x = THREE.MathUtils.lerp(x0, x1, i / nx),
            z = THREE.MathUtils.lerp(z0, z1, j / nz),
            y = heightAt(x, z, NaN);
          vert.push(x, Number.isFinite(y) ? y + 0.008 : 0, z);
          uv.push(i / nx, j / nz);
          valid.push(Number.isFinite(y));
        }
      for (let j = 0; j < nz; j++)
        for (let i = 0; i < nx; i++) {
          const a = j * (nx + 1) + i,
            b = a + 1,
            c = a + nx + 1,
            d = c + 1;
          if (
            [a, b, c, d].every((n) => valid[n]) &&
            Math.max(...[a, b, c, d].map((n) => vert[n * 3 + 1])) -
              Math.min(...[a, b, c, d].map((n) => vert[n * 3 + 1])) <
              0.055
          )
            tri.push(a, c, b, b, c, d);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(vert, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(tri);
      g.computeVertexNormals();
      base.add(new THREE.Mesh(g, routedBoard(voice)));
      for (let step = 0; step < 8; step++) {
        const x = 0.14 + step * 0.173,
          sgn = voice ? -1 : 1;
        if (step < 7) {
          const xx = x + 0.086;
          for (let k = 0; k < 2; k++) {
            const zz = cz + (k ? -0.018 : 0.02),
              h = heightAt(xx, zz, NaN);
            if (!Number.isFinite(h)) continue;
            const smd = createBox(0.016, 0.006, 0.01, k ? ceramic : chipMat);
            smd.position.set(xx, h + 0.014, zz);
            base.add(smd);
            for (const side of [-1, 1]) {
              const terminal = createBox(0.005, 0.004, 0.012, solder);
              terminal.position.set(xx + side * 0.009, h + 0.012, zz);
              base.add(terminal);
            }
          }
        }
        const x2 = x + 0.07,
          z2 = cz + sgn * 0.052;
        const points = [
            [x + 0.03, cz + sgn * 0.025],
            [x + 0.053, cz + sgn * 0.049],
            [x2, z2]
          ],
          coords = points.map(([xx, zz]) => [xx, heightAt(xx, zz, NaN) + 0.013, zz]);
        if (
          coords.every((v) => Number.isFinite(v[1])) &&
          Math.max(...coords.map((v) => v[1])) - Math.min(...coords.map((v) => v[1])) < 0.065
        ) {
          base.add(createTube(coords, 0.00175, traceMat));
          const y = coords[2][1],
            pad = roundCap(0.006, 0.003, solder);
          pad.position.set(x2, y, z2);
          base.add(pad);
          if (step % 3 !== 1) {
            const part = createBox(0.026, 0.01, 0.014, step % 2 ? chipMat : ceramic);
            part.position.set(x2 + 0.023, y + 0.005, z2);
            base.add(part);
            for (const side of [-1, 1]) {
              const terminal = createBox(0.007, 0.006, 0.014, solder);
              terminal.position.set(x2 + 0.023 + side * 0.012, y + 0.004, z2);
              base.add(terminal);
            }
          }
        }
      }
    }
    // A very small wiring harness and two exposed chips at the edge of the controls.
    for (const [x, z, w] of [
      [-0.85, -0.31, 0.1],
      [-0.37, -0.31, 0.095],
      [1.81, -0.24, 0.07]
    ]) {
      const y = heightAt(x, z, NaN);
      if (!Number.isFinite(y)) continue;
      const carrier = stampedBox(w + 0.036, 0.013, w * 0.77, pcbMat);
      carrier.position.set(x, y + 0.008, z);
      base.add(carrier);
      const chip = stampedBox(w, 0.022, w * 0.55, chipMat);
      chip.position.set(x, y + 0.024, z);
      base.add(chip);
      for (let i = 0; i < 5; i++)
        for (const side of [-1, 1]) {
          const pin = createBox(0.006, 0.005, 0.021, solder);
          pin.position.set(x - w * 0.37 + i * w * 0.185, y + 0.014, z + side * w * 0.36);
          base.add(pin);
        }
    }
  }
  for (let voice = 0; voice < 2; voice++) {
    for (let step = 0; step < 8; step++) {
      const x = 0.14 + step * 0.173;
      const z = voice ? 0.063 : -0.098;
      const y = heightAt(x, z) + 0.025;
      const ring = turned(
        [
          [0, -0.013],
          [0.057, -0.013],
          [0.057, -0.006],
          [0.054, -0.002],
          [0.051, 0.011],
          [0.045, 0.013],
          [0, 0.013]
        ],
        alloy
      );
      ring.position.set(x, y, z);
      base.add(ring);
      const surface = actualMetal(voice ? '#424c43' : '#474c4e', 0.62, 0.38, 911 + step * 17 + voice * 97);
      const cap = roundCap(0.045, 0.037, surface);
      cap.position.set(x, y + 0.028, z);
      base.add(cap);
      const value = textPlate(0.054, 0.038, '0', '#c5d6c6', '#1b241f');
      let ledMaterial = null;
      {
        const bezel = roundCap(0.014, 0.007, blackAlloy);
        bezel.position.set(x, y + 0.022, z + 0.039);
        base.add(bezel);
        ledMaterial = new THREE.MeshStandardMaterial({
          color: '#34423a',
          emissive: '#000000',
          emissiveIntensity: 0,
          roughness: 0.29,
          metalness: 0.06
        });
        const lens = roundCap(0.009, 0.01, ledMaterial);
        lens.position.set(x, y + 0.028, z + 0.039);
        base.add(lens);
        // A thin translucent status collar, like a real illuminated industrial pushbutton.
        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.039, 0.0031, 6, 40), ledMaterial);
        collar.rotation.x = -Math.PI / 2;
        collar.position.set(x, y + 0.038, z);
        base.add(collar);
        attach(collar, { kind: 'step', voice, step });
        attach(lens, { kind: 'step', voice, step });
      }
      value.mesh.position.set(x, y + 0.048, z);
      base.add(value.mesh);
      attach(cap, { kind: 'step', voice, step });
      attach(value.mesh, { kind: 'step', voice, step });
      boards[voice][step] = { material: surface, mesh: cap, on: false, value, ledMaterial };
      if ((step + voice * 2) % 3 === 1)
        seedling(cap, 0.01, 0.012, -0.03, 0.07 + (step % 3) * 0.012, 990 + step * 17 + voice * 107, 1);
      if ((step + voice) % 4 === 0)
        seedling(base, x + 0.043, y + 0.009, z - 0.022, 0.084, 1341 + step * 39 + voice * 71, 2);
    }
  }

  for (const [effect, x, z, colour] of [
    ['filter', -1.22, 0.19, '#1b2020'],
    ['delay', -1.44, 0.15, '#282c2d'],
    ['dirt', 1.59, 0.01, '#202322'],
    ['tempo', 1.79, -0.08, '#242b2b'],
    ['volume0', -1.08, 0.175, '#72827a'],
    ['volume1', 1.8, 0.145, '#799a71']
  ]) {
    const y = heightAt(x, z) + 0.02;
    const ring = turned(
      [
        [0, -0.012],
        [0.079, -0.012],
        [0.079, -0.005],
        [0.074, 0.003],
        [0.067, 0.012],
        [0, 0.012]
      ],
      alloy
    );
    ring.position.set(x, y, z);
    base.add(ring);
    const pivot = new THREE.Group();
    pivot.position.set(x, y + 0.045, z);
    base.add(pivot);
    const cap = turned(
      [
        [0, -0.034],
        [0.057, -0.034],
        [0.065, -0.028],
        [0.065, -0.017],
        [0.059, -0.014],
        [0.059, 0.024],
        [0.054, 0.031],
        [0.043, 0.035],
        [0, 0.035]
      ],
      actualMetal(effect.startsWith('volume') ? '#a1aeb7' : '#515d68', 0.48, 0.64, 428 + Math.round(x * 193))
    );
    pivot.add(cap);
    {
      // Fine machined vertical grip flutes around each dial; a fixed retaining washer below.
      const flutes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.005, 0.037, 0.005), collarFinish, 32);
      const mt = new THREE.Matrix4(),
        v = new THREE.Vector3(),
        q = new THREE.Quaternion(),
        u = new THREE.Vector3(0, 1, 0),
        one = new THREE.Vector3(1, 1, 1);
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        v.set(Math.sin(a) * 0.059, 0.005, Math.cos(a) * 0.059);
        q.setFromAxisAngle(u, a);
        mt.compose(v, q, one);
        flutes.setMatrixAt(i, mt);
      }
      pivot.add(flutes);
      const inset = roundCap(0.04, 0.004, blackAlloy);
      inset.position.y = 0.034;
      pivot.add(inset);
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI * 0.78 + (i * Math.PI * 1.56) / 8,
          tick = createBox(0.0025, 0.0017, i % 2 === 0 ? 0.01 : 0.006, collarFinish);
        tick.position.set(x + Math.sin(a) * 0.071, y + 0.012, z + Math.cos(a) * 0.071);
        tick.rotation.y = a;
        base.add(tick);
      }
    }
    const mark = createBox(0.005, 0.003, 0.028, createMaterial('#b9c9d2', 0.59, 0.18));
    mark.position.set(0, 0.038, 0.023);
    pivot.add(mark);
    knobs[effect] = pivot;
    if (effect === 'filter' || effect === 'dirt' || effect === 'volume1')
      seedling(pivot, -0.035, 0.03, -0.014, 0.104, Math.round((x + 3) * 489), 2);
    const action = effect.startsWith('volume')
      ? { kind: 'volume', voice: Number(effect.at(-1)) }
      : { kind: 'effect', effect };
    attach(cap, action);
    const labels = {
      filter: 'FILTER',
      delay: 'ECHO',
      dirt: 'DRIVE',
      tempo: 'BPM',
      volume0: 'VOL 1',
      volume1: 'VOL 2'
    };
    const label = textPlate(0.125, 0.06, labels[effect], '#dcf0d7', '#18201e').mesh;
    label.position.set(x, y + 0.071, z + 0.115);
    base.add(label);
    attach(label, action);
  }

  const controls = [
    ['bass', -0.97, -0.188],
    ['lead', -0.775, -0.188],
    ['auto', -0.58, -0.188],
    ['vary', -0.385, -0.188],
    ['octaveDown', -0.99, -0.03],
    ['octaveUp', -0.795, -0.03],
    ['muteBass', -0.6, -0.03],
    ['muteLead', -0.405, -0.03]
  ];
  for (const [id, x, z] of controls) {
    const y = heightAt(x, z) + 0.029;
    const rim = stampedBox(0.149, 0.027, 0.107, alloy);
    rim.position.set(x, y, z);
    base.add(rim);
    const material = actualMetal('#8999a3', 0.61, 0.45, Math.round((x + 4) * 1129));
    const cap = stampedBox(0.129, 0.038, 0.086, material);
    cap.position.set(x, y + 0.021, z);
    base.add(cap);
    const print = stamp(id, 0.105, 0.068);
    print.position.set(x, y + 0.042, z);
    base.add(print);
    const ledMaterial = createMaterial('#23302b', 0.37, 0.35);
    const led = roundCap(0.009, 0.009, ledMaterial);
    led.position.set(x - 0.052, y + 0.046, z - 0.035);
    base.add(led);
    littleScrew(base, x + 0.064, y + 0.014, z + 0.044, 0.006, 1.1);
    pads[id] = { material, ledMaterial };
    if (['bass', 'auto', 'octaveUp', 'muteLead'].includes(id))
      seedling(cap, 0.043, 0.018, -0.028, 0.084, Math.round((x + 3) * 783), 2);
    for (const hit of [cap, print]) attach(hit, { kind: id });
  }

  // Two physical random controls sit at the head of the corresponding step rows.
  for (let v = 0; v < 2; v++) {
    const x = -0.025,
      z = v ? 0.065 : -0.098,
      y = heightAt(x, z) + 0.036;
    const housing = stampedBox(0.124, 0.041, 0.108, alloy);
    housing.position.set(x, y, z);
    base.add(housing);
    const button = stampedBox(0.105, 0.022, 0.087, actualMetal('#596465', 0.59, 0.48, 931 + v));
    button.position.set(x, y + 0.031, z);
    base.add(button);
    const face = textPlate(0.1, 0.076, 'R50');
    face.mesh.position.set(x, y + 0.044, z);
    base.add(face.mesh);
    randomLabels[v] = face;
    const act = { kind: 'random', voice: v };
    attach(button, act);
    attach(face.mesh, act);
    attach(housing, act);
  }
  // The A/B switch controls which of the two eight-step note phrases is being edited.
  {
    const x = 1.555,
      z = -0.255,
      y = Math.max(0.678, heightAt(x, z) + 0.041);
    const plate = stampedBox(0.135, 0.035, 0.115, blackAlloy);
    plate.position.set(x, y, z);
    barLabel = textPlate(0.112, 0.09, 'A');
    barLabel.mesh.position.set(x, y + 0.02, z);
    base.add(plate, barLabel.mesh);
    attach(plate, { kind: 'bar' });
    attach(barLabel.mesh, { kind: 'bar' });
  }

  const scope = oscilloscope();
  {
    // A compact instrument-grade, three-channel display, on actual mounting feet.
    const sx = 0.66,
      sz = -0.253,
      sy = 0.647,
      display = new THREE.Group();
    display.position.set(sx, sy, sz);
    display.rotation.x = -0.07;
    base.add(display);
    const chassis = stampedBox(0.713, 0.04, 0.246, blackAlloy);
    display.add(chassis);
    const bezel = stampedBox(0.692, 0.012, 0.232, alloy);
    bezel.position.y = 0.019;
    display.add(bezel);
    const gasket = createBox(0.618, 0.008, 0.204, hardware.rubber);
    gasket.position.y = 0.025;
    display.add(gasket);
    scope.mesh.position.set(0, 0.03, 0);
    display.add(scope.mesh);
    const cover = createBox(
      0.601,
      0.003,
      0.191,
      new THREE.MeshPhysicalMaterial({
        color: '#b8d5c7',
        roughness: 0.19,
        metalness: 0.06,
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
        clearcoat: 1
      })
    );
    cover.position.y = 0.032;
    display.add(cover);
    for (const side of [-1, 1]) {
      const x = sx + side * 0.3,
        z = sz + 0.1,
        hit = heightAt(x, z, sy - 0.08);
      const h = Math.max(0.028, sy - hit - 0.012),
        foot = createBox(0.058, h, 0.067, blackAlloy);
      foot.position.set(x, sy - h / 2 - 0.012, z);
      base.add(foot);
      const mount = stampedBox(0.098, 0.014, 0.101, alloy);
      mount.position.set(x, hit + 0.008, z + 0.018);
      base.add(mount);
      for (const q of [-1, 1]) littleScrew(display, side * 0.327, 0.029, q * 0.092, 0.007, side);
    }
    const edgeLabel = textPlate(0.062, 0.065, 'SIG', '#a8b7b0', null).mesh;
    edgeLabel.position.set(-0.32, 0.031, 0);
    display.add(edgeLabel);
  }
  // Daughterboards, with surface-mounted chips, solder joints, vias and wiring.
  // Added where the trunk has exposed real surface, without covering performance controls.
  const pcb = createMaterial('#263e32', 0.77, 0.12),
    tin = createMaterial('#a3a6a1', 0.4, 0.76),
    epoxy = createMaterial('#242828', 0.76, 0.04),
    ceramic = createMaterial('#8e9a98', 0.75, 0.04),
    copperTrace = createMaterial('#838e91', 0.64, 0.52),
    mask = createMaterial('#151c19', 0.74, 0.15);
  function daughterboard(x, z, w, d, angle, withControls = false) {
    const y = heightAt(x, z, NaN);
    if (!Number.isFinite(y)) return;
    const g = new THREE.Group();
    g.position.set(x, y + 0.032, z);
    g.rotation.y = angle;
    base.add(g);
    const substrate = createBox(w, 0.013, d, pcb);
    g.add(substrate);
    const backing = createBox(w - 0.02, 0.01, d - 0.02, mask);
    backing.position.y = -0.011;
    g.add(backing);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        littleScrew(g, sx * (w / 2 - 0.014), 0.009, sz * (d / 2 - 0.014), 0.006, angle);
        const local = new THREE.Vector3(sx * (w / 2 - 0.014), 0, sz * (d / 2 - 0.014)).applyAxisAngle(
          new THREE.Vector3(0, 1, 0),
          angle
        );
        const hit = heightAt(x + local.x, z + local.z, NaN);
        if (Number.isFinite(hit) && hit < y + 0.018) {
          const h = y + 0.018 - hit;
          const foot = createCylinder(0.009, 0.013, h, blackAlloy, 12);
          foot.position.set(x + local.x, hit + h / 2, z + local.z);
          base.add(foot);
        }
      }
    function chip(cx, cz, ww, dd, n) {
      const packageBody = createBox(ww, 0.017, dd, epoxy);
      packageBody.position.set(cx, 0.018, cz);
      g.add(packageBody);
      const mark = textPlate(ww * 0.72, dd * 0.46, n === 6 ? 'U02' : 'U01', '#b5b5a2', null).mesh;
      mark.position.set(cx, 0.027, cz);
      g.add(mark);
      for (let i = 0; i < n; i++)
        for (const side of [-1, 1]) {
          const xx = cx - ww * 0.42 + (ww * 0.84 * i) / (n - 1),
            zz = cz + side * (dd / 2 + 0.009);
          const pin = createBox(0.004, 0.004, 0.018, tin);
          pin.position.set(xx, 0.0098, zz);
          g.add(pin);
          const trace = createBox(0.002, 0.0008, 0.02, copperTrace);
          trace.position.set(xx, 0.0071, zz + side * 0.016);
          g.add(trace);
          const via = createCylinder(0.0027, 0.0027, 0.002, tin, 8);
          via.position.set(xx, 0.008, zz + side * 0.026);
          g.add(via);
        }
    }
    if (!withControls) {
      chip(-w * 0.16, 0, w * 0.35, d * 0.35, 8);
      chip(w * 0.25, d * 0.14, w * 0.21, d * 0.25, 6);
      for (let i = 0; i < 4; i++) {
        const xx = -w * 0.32 + i * w * 0.13,
          zz = -d * 0.35;
        const comp = createBox(0.016, 0.006, 0.01, i % 2 ? ceramic : epoxy);
        comp.position.set(xx, 0.011, zz);
        g.add(comp);
        for (const q of [-1, 1]) {
          const pad = createBox(0.005, 0.004, 0.011, tin);
          pad.position.set(xx + q * 0.008, 0.009, zz);
          g.add(pad);
        }
      }
      return;
    }
    // Real controls on the small left board: original bed / local file and its level.
    chip(-w * 0.28, -d * 0.2, 0.05, 0.035, 6);
    const pivot = new THREE.Group();
    pivot.position.set(-w * 0.28, 0.033, d * 0.13);
    g.add(pivot);
    knobs.bedLevel = pivot;
    const ring = roundCap(0.043, 0.011, alloy);
    ring.position.set(-w * 0.28, 0.013, d * 0.13);
    g.add(ring);
    const dial = turned(
      [
        [0, -0.021],
        [0.033, -0.021],
        [0.038, -0.015],
        [0.038, 0.017],
        [0.03, 0.023],
        [0, 0.023]
      ],
      blackAlloy
    );
    pivot.add(dial);
    const mark = createBox(0.003, 0.002, 0.024, createMaterial('#b6c8d1', 0.65, 0.12));
    mark.position.set(0, 0.024, 0.009);
    pivot.add(mark);
    attach(dial, { kind: 'bedLevel' });
    const volLabel = textPlate(0.094, 0.034, 'MIX', '#cad0bf', '#213127').mesh;
    volLabel.position.set(-w * 0.28, 0.01, d * 0.42);
    g.add(volLabel);
    attach(volLabel, { kind: 'bedLevel' });
    for (const [kind, cx, label] of [
      ['bed', w * 0.018, 'BED'],
      ['bedFile', w * 0.31, 'FILE']
    ]) {
      const cz = 0.004,
        seat = stampedBox(0.086, 0.015, 0.1, alloy);
      seat.position.set(cx, 0.015, cz);
      g.add(seat);
      const cap = stampedBox(0.073, 0.021, 0.081, blackAlloy);
      cap.position.set(cx, 0.031, cz);
      g.add(cap);
      const face = textPlate(0.068, 0.07, label, '#d7e5d3', '#252d29');
      face.mesh.position.set(cx, 0.044, cz);
      g.add(face.mesh);
      attach(seat, { kind });
      attach(cap, { kind });
      attach(face.mesh, { kind });
      if (kind === 'bed') {
        bedLamp = new THREE.MeshStandardMaterial({
          color: '#40564a',
          emissive: '#8bc675',
          emissiveIntensity: 0.75,
          roughness: 0.29
        });
        const led = createCylinder(0.006, 0.006, 0.006, bedLamp, 12);
        led.position.set(cx, 0.013, cz - 0.068);
        g.add(led);
      } else bedFileFace = face;
    }
    seedling(g, w * 0.4, 0.008, -d * 0.36, 0.073, 728, 2);
  }
  {
    daughterboard(-1.69, 0.325, 0.31, 0.217, -0.12, true);
    daughterboard(-0.81, -0.245, 0.19, 0.105, 0.15);
    daughterboard(1.97, -0.105, 0.18, 0.108, -0.28);
    daughterboard(1.83, -0.185, 0.14, 0.075, 0.25);
  }
  for (let voice = 0; voice < 2; voice++) {
    const x = 1.2 + voice * 0.174,
      z = -0.243;
    const y = Math.max(0.678, heightAt(x, z) + 0.041);
    const plate = stampedBox(0.123, 0.038, 0.115, blackAlloy);
    plate.position.set(x, y, z);
    const face = stamp(voice ? 'waveLead' : 'waveBass', 0.103, 0.084);
    face.position.set(x, y + 0.021, z);
    base.add(plate, face);
    attach(plate, { kind: 'wave', voice });
    attach(face, { kind: 'wave', voice });
    waveLeds[voice] = Array.from({ length: 3 }, (_, i) => {
      const light = createMaterial('#14201b', 0.35, 0.41);
      const led = createCylinder(0.009, 0.009, 0.009, light, 10);
      led.position.set(x + (i - 1) * 0.025, y + 0.026, z + 0.047);
      base.add(led);
      return light;
    });
  }

  const leverBase = stampedBox(0.13, 0.027, 0.19, alloy);
  const sx = -1.24,
    sz = 0.365,
    sy = heightAt(sx, sz, 0.38) + 0.009;
  leverBase.position.set(sx, sy, sz);
  base.add(leverBase);
  const lever = createCylinder(0.021, 0.025, 0.096, hardware.screw, 14);
  lever.position.set(sx, sy + 0.051, sz);
  lever.rotation.x = -0.37;
  base.add(lever);
  seedling(leverBase, 0.04, 0.014, -0.055, 0.128, 843, 3);
  const playStamp = stamp('transport', 0.105, 0.075);
  playStamp.position.set(sx, sy + 0.052, sz + 0.137);
  base.add(playStamp);
  for (const hit of [leverBase, lever, playStamp]) attach(hit, { kind: 'transport' });

  for (const [x, z] of [
    [-0.51, -0.14],
    [-0.22, -0.16],
    [0.09, -0.24]
  ]) {
    const y = heightAt(x, z);
    const jack = turned(
      [
        [0, -0.011],
        [0.046, -0.011],
        [0.046, -0.006],
        [0.042, 0.006],
        [0.035, 0.011],
        [0, 0.011]
      ],
      alloy
    );
    jack.position.set(x, y + 0.012, z);
    const hole = createCylinder(0.021, 0.021, 0.005, hardware.rubber, 14);
    hole.position.set(x, y + 0.026, z);
    base.add(jack, hole);
    seedling(jack, 0.025, 0.013, -0.012, 0.107, Math.round((x + 1) * 1279), 2);
  }
  base.add(
    createTube(
      [
        [-0.51, 0.45, -0.14],
        [-0.46, 0.82, -0.22],
        [-0.29, 0.94, -0.32],
        [-0.13, 0.91, -0.36],
        [0.09, 0.61, -0.24]
      ],
      0.016,
      hardware.cable
    )
  );
  base.add(
    createTube(
      [
        [-0.22, 0.55, -0.16],
        [-0.15, 0.84, -0.14],
        [0.02, 0.92, -0.27],
        [0.18, 0.79, -0.36],
        [0.32, 0.6, -0.04]
      ],
      0.013,
      createMaterial('#3c4647', 0.76, 0.12)
    )
  );

  if (refinedResources) {
    const moss = refinedResources[0],
      weed = refinedResources[1],
      lists = moss.map(() => []);
    let seed = 3814;
    const r = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const m4 = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      p3 = new THREE.Vector3(),
      s3 = new THREE.Vector3(),
      upAxis = new THREE.Vector3(0, 1, 0);
    for (const [cx, cz, rx, rz, count] of [
      [-1.72, 0.31, 0.16, 0.1, 160],
      [-1.52, 0.39, 0.09, 0.07, 75],
      [-0.83, -0.27, 0.1, 0.06, 70],
      [1.94, -0.11, 0.12, 0.1, 170],
      [1.99, 0.12, 0.07, 0.07, 60]
    ]) {
      for (let i = 0; i < count; i++) {
        const a = r() * Math.PI * 2,
          rad = Math.sqrt(r()),
          x = cx + Math.cos(a) * rx * rad,
          z = cz + Math.sin(a) * rz * rad;
        const y = heightAt(x, z, NaN);
        if (!Number.isFinite(y)) continue;
        const index = Math.floor(r() * moss.length),
          k = 1.1 + r() * 1.7;
        p3.set(x, y - 0.002, z);
        q.setFromAxisAngle(upAxis, r() * Math.PI * 2);
        s3.set(k, k * 0.85, k);
        m4.compose(p3, q, s3);
        lists[index].push(m4.clone());
      }
    }
    moss.forEach((v, i) => {
      const arr = lists[i];
      if (!arr.length) return;
      const mesh = new THREE.InstancedMesh(v.geometry, v.material, arr.length);
      arr.forEach((matrix, j) => mesh.setMatrixAt(j, matrix));
      base.add(mesh);
    });
    for (const [x, z, i, scale] of [
      [-1.73, 0.3, 2, 0.95],
      [1.94, 0.09, 3, 0.85],
      [-0.84, -0.27, 4, 0.65]
    ]) {
      let best = null;
      for (let j = 0; j < 9; j++) {
        const a = j * 2.39,
          rr = j === 0 ? 0 : 0.035,
          xx = x + Math.cos(a) * rr,
          zz = z + Math.sin(a) * rr,
          y = heightAt(xx, zz, NaN);
        if (Number.isFinite(y) && (!best || y > best.y)) best = { x: xx, y, z: zz };
      }
      if (best) {
        const v = weed[i % weed.length],
          mesh = new THREE.Mesh(v.geometry, v.material);
        mesh.position.set(best.x, best.y + 0.003, best.z);
        mesh.scale.setScalar(scale);
        mesh.rotation.y = r() * 6.28;
        base.add(mesh);
      }
    }
  }
  const boxBounds = new THREE.Box3().setFromObject(asset.scene);

  base.position.y = -boxBounds.min.y;

  const shadow = contactShadow();
  rig.add(shadow);
  let floorShadow;
  {
    base.traverse((node) => {
      if (node.isMesh) {
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        if (materials.some((m) => !m.transparent)) {
          node.castShadow = node.geometry.type !== 'PlaneGeometry';
          node.receiveShadow = true;
        }
      }
    });
    floorShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.ShadowMaterial({ opacity: 0.3, depthWrite: false })
    );
    floorShadow.rotation.x = -Math.PI / 2;
    floorShadow.position.y = -0.018;
    floorShadow.receiveShadow = true;
    scene.add(floorShadow);
  }
  const reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.105, 0.13, 40).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#9efb82', side: THREE.DoubleSide })
  );
  reticle.visible = false;
  scene.add(reticle);

  let mode = 'preview',
    manualLocked = false,
    offsetX = 0,
    offsetZ = 0,
    userScale = 1,
    grab = null;
  let orbitYaw = 0.028,
    orbitPitch = 0.55,
    pitchChanged = false,
    viewZoom = 1;
  let pinch = null,
    knobGrab = null;
  const pointers = new Map();
  let session = null,
    hitSource = null,
    localSpace = null,
    positionHit = null,
    anchor = null;
  let xrPlaced = false,
    placedYaw = 0,
    xrRevision = 0;
  let containerW = 1,
    containerH = 1;

  function positionCamera() {
    const radius = 6.6;
    camera.position.set(
      Math.sin(orbitYaw) * Math.cos(orbitPitch) * radius,
      0.62 + Math.sin(orbitPitch) * radius,
      Math.cos(orbitYaw) * Math.cos(orbitPitch) * radius
    );
    camera.lookAt(0, 0.62, 0);
    camera.updateMatrixWorld();
  }

  function layout() {
    containerW = Math.max(1, host.clientWidth);
    containerH = Math.max(1, host.clientHeight);
    const aspect = containerW / containerH;
    if (!pitchChanged) orbitPitch = aspect < 0.76 ? 0.82 : 0.55;
    positionCamera();
    const halfY = Math.max(1.75, 2.83 / aspect);
    camera.top = halfY;
    camera.bottom = -halfY;
    camera.left = -halfY * aspect;
    camera.right = halfY * aspect;
    camera.zoom = viewZoom;
    camera.updateProjectionMatrix();
    if (!renderer.xr.isPresenting) renderer.setSize(containerW, containerH, false);
  }

  function updateZoom(next) {
    viewZoom = THREE.MathUtils.clamp(next, 0.62, 2.85);
    camera.zoom = viewZoom;
    camera.updateProjectionMatrix();
  }

  new ResizeObserver(layout).observe(host);
  layout();

  const pointing = new THREE.Raycaster();
  const coords = new THREE.Vector2();
  const hitControl = () => pointing.intersectObjects(playable, false)[0]?.object.userData.action;
  const rayClick = () => {
    const action = hitControl();
    if (action) onAction(action);
  };

  function setPreview(modeName) {
    mode = modeName;
    shadow.material.color.set(modeName === 'preview' ? '#030302' : '#ffffff');
    {
      shadow.visible = modeName !== 'preview' || false;
      floorShadow.visible = modeName === 'preview';
      renderer.shadowMap.enabled = modeName === 'preview';
    }

    manualLocked = false;
    offsetX = 0;
    offsetZ = 0;
    userScale = modeName === 'camera' ? 0.88 : 1;
    orbitYaw = 0.028;
    pitchChanged = false;
    viewZoom = 1;
    rig.visible = true;
    rig.position.set(0, 0, modeName === 'camera' ? -0.11 : 0);
    rig.rotation.set(0, -0.055, 0);
    rig.scale.setScalar(userScale);
    reticle.visible = false;
    layout();
  }

  function pointerRay(event) {
    const bounds = canvas.getBoundingClientRect();
    coords.set(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      (-(event.clientY - bounds.top) / bounds.height) * 2 + 1
    );
    pointing.setFromCamera(coords, camera);
  }

  const gap = () => {
    const [a, b] = pointers.values();
    return Math.max(12, Math.hypot(a.x - b.x, a.y - b.y));
  };

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || mode === 'xr') return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    canvas.setPointerCapture(event.pointerId);
    if (pointers.size === 2 && mode === 'preview' && !knobGrab) {
      pinch = { distance: gap(), zoom: viewZoom };
      grab = null;
      return;
    }
    if (pointers.size !== 1) return;
    if (mode === 'preview' || (mode === 'camera' && manualLocked)) {
      pointerRay(event);
      const hit = hitControl();
      if (hit && ['effect', 'volume', 'step', 'random', 'bedLevel'].includes(hit.kind)) {
        const value =
          hit.kind === 'step'
            ? pitchValues[hit.voice][hit.step]
            : hit.kind === 'random'
              ? randomValues[hit.voice]
              : (knobValues[
                  hit.kind === 'volume'
                    ? 'volume' + hit.voice
                    : hit.kind === 'bedLevel'
                      ? 'bedLevel'
                      : hit.effect
                ] ?? 0.5);
        knobGrab = {
          pointer: event.pointerId,
          action: hit,
          x: event.clientX,
          y: event.clientY,
          value,
          moved: false,
          started: performance.now(),
          shift: event.shiftKey
        };
        onHover(hit);
        return;
      }
    }
    grab = {
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      yaw: orbitYaw,
      pitch: orbitPitch,
      offsetX,
      offsetZ,
      moved: false
    };
  });

  canvas.addEventListener('pointermove', (event) => {
    if (pointers.has(event.pointerId)) pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (knobGrab?.pointer === event.pointerId) {
      const dx = event.clientX - knobGrab.x,
        dy = knobGrab.y - event.clientY;
      if (!knobGrab.moved && Math.hypot(dx, dy) < 3) return;
      knobGrab.moved = true;
      const delta = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
      const action = knobGrab.action;
      if (action.kind === 'step')
        onAction({
          kind: 'pitch',
          voice: action.voice,
          step: action.step,
          value: THREE.MathUtils.clamp(Math.round(knobGrab.value + delta / 12), -12, 12)
        });
      else onAction({ ...action, value: THREE.MathUtils.clamp(knobGrab.value + delta / 180, 0, 1) });
      onHover(action);
      canvas.style.cursor = 'ns-resize';
      return;
    }
    if (pinch && pointers.size >= 2) {
      updateZoom((pinch.zoom * gap()) / pinch.distance);
      return;
    }
    if (grab?.pointer !== event.pointerId) {
      if (event.pointerType === 'mouse') {
        pointerRay(event);
        const hit = hitControl();
        canvas.style.cursor =
          hit && ['effect', 'volume', 'step', 'random', 'bedLevel'].includes(hit.kind)
            ? 'ns-resize'
            : hit
              ? 'pointer'
              : 'grab';
        onHover(hit ?? null);
      }
      return;
    }
    const dx = event.clientX - grab.x;
    const dy = event.clientY - grab.y;
    if (!grab.moved && Math.hypot(dx, dy) < 6) return;
    grab.moved = true;
    if (mode === 'camera' && !manualLocked) {
      offsetX = THREE.MathUtils.clamp(
        grab.offsetX + (dx * (camera.right - camera.left)) / containerW,
        -2.25,
        2.25
      );
      offsetZ = THREE.MathUtils.clamp(
        grab.offsetZ + ((dy * (camera.top - camera.bottom)) / containerH) * 1.52,
        -2.6,
        2.65
      );
      rig.position.set(offsetX, 0, offsetZ - 0.11);
    } else if (mode === 'preview') {
      orbitYaw = (grab.yaw - dx * 0.01) % (Math.PI * 2);
      orbitPitch = THREE.MathUtils.clamp(grab.pitch + dy * 0.006, 0.13, 1.35);
      pitchChanged = true;
      positionCamera();
      canvas.style.cursor = 'grabbing';
    }
  });

  function release(event) {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinch = null;
    if (knobGrab?.pointer === event.pointerId) {
      const active = knobGrab;
      knobGrab = null;
      if (event.type === 'pointerup' && !active.moved) {
        const reset =
          active.action.kind === 'random' && (active.shift || performance.now() - active.started > 650);
        onAction({ ...active.action, reset });
      }
      canvas.style.cursor = 'grab';
      return;
    }
    if (grab?.pointer !== event.pointerId) return;
    const tapped = event.type === 'pointerup' && !grab.moved;
    grab = null;
    if (tapped && (mode === 'preview' || (mode === 'camera' && manualLocked))) {
      pointerRay(event);
      rayClick();
    }
    canvas.style.cursor = 'grab';
  }

  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('lostpointercapture', release);
  canvas.addEventListener('pointerleave', () => {
    if (!knobGrab) onHover(null);
  });
  canvas.addEventListener(
    'wheel',
    (event) => {
      if (mode !== 'preview') return;
      event.preventDefault();
      pointerRay(event);
      const hit = hitControl();
      if (hit && ['effect', 'volume', 'step', 'random', 'bedLevel'].includes(hit.kind)) {
        if (hit.kind === 'step')
          onAction({
            kind: 'pitch',
            voice: hit.voice,
            step: hit.step,
            value: THREE.MathUtils.clamp(
              pitchValues[hit.voice][hit.step] + (event.deltaY < 0 ? 1 : -1),
              -12,
              12
            )
          });
        else if (hit.kind === 'random') {
          const values = [0.25, 0.5, 1],
            i = values.indexOf(randomValues[hit.voice]);
          onAction({ ...hit, value: values[THREE.MathUtils.clamp(i + (event.deltaY < 0 ? 1 : -1), 0, 2)] });
        } else {
          const key =
            hit.kind === 'volume' ? 'volume' + hit.voice : hit.kind === 'bedLevel' ? 'bedLevel' : hit.effect;
          onAction({
            ...hit,
            value: THREE.MathUtils.clamp((knobValues[key] ?? 0.5) - event.deltaY / 1200, 0, 1)
          });
        }
        onHover(hit);
        return;
      }
      updateZoom(viewZoom * Math.exp(-THREE.MathUtils.clamp(event.deltaY, -150, 150) * 0.0028));
    },
    { passive: false }
  );

  function selectXR(event) {
    const frame = event.frame;
    if (!xrPlaced) {
      if (!positionHit) return;
      const placed = positionHit;
      const token = xrRevision;
      const pose = placed.getPose(localSpace);
      if (!pose) return;
      const viewer = frame.getViewerPose(localSpace)?.transform.position;
      rig.position.set(pose.transform.position.x, pose.transform.position.y, pose.transform.position.z);
      placedYaw = viewer ? Math.atan2(viewer.x - rig.position.x, viewer.z - rig.position.z) : 0;
      rig.rotation.set(0, placedYaw, 0);
      rig.visible = true;
      reticle.visible = false;
      xrPlaced = true;
      if (placed.createAnchor)
        placed
          .createAnchor()
          .then((value) => {
            if (!session || xrRevision !== token) value.delete();
            else anchor = value;
          })
          .catch(() => {});
      onPlace(true);
      return;
    }
    const pose = frame.getPose(event.inputSource.targetRaySpace, localSpace);
    if (!pose) return;
    const q = pose.transform.orientation;
    const direction = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w));
    const origin = pose.transform.position;
    pointing.set(new THREE.Vector3(origin.x, origin.y, origin.z), direction);
    rayClick();
  }

  function render(time, frame) {
    if (mode === 'xr' && frame && localSpace) {
      if (!xrPlaced && hitSource) {
        positionHit = null;
        reticle.visible = false;
        for (const hit of frame.getHitTestResults(hitSource)) {
          const pose = hit.getPose(localSpace);
          if (!pose || pose.transform.matrix[5] < 0.72) continue;
          positionHit = hit;
          reticle.position.set(
            pose.transform.position.x,
            pose.transform.position.y + 0.004,
            pose.transform.position.z
          );
          reticle.visible = true;
          break;
        }
      } else if (anchor) {
        const pose = frame.getPose(anchor.anchorSpace, localSpace);
        if (pose)
          rig.position.set(pose.transform.position.x, pose.transform.position.y, pose.transform.position.z);
      }
    }
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(render);
  setPreview('preview');

  return {
    setPreview,
    lockPlacement() {
      manualLocked = true;
      onPlace(false);
    },
    size(value) {
      userScale = (mode === 'camera' ? 0.88 : 1) * value;
      rig.scale.setScalar(userScale);
    },
    zoom(factor) {
      if (mode === 'preview') updateZoom(viewZoom * factor);
    },
    pattern(pattern, step = -1) {
      boards.forEach((row, voice) =>
        row.forEach((item, i) => {
          const enabled = pattern[voice][i];
          if (item.ledMaterial) {
            const l = item.ledMaterial;
            l.color.set(enabled ? (voice ? '#53734c' : '#627b83') : '#25322d');
            l.emissive.set(i === step ? '#c5ee89' : enabled ? (voice ? '#7db54e' : '#8bd5bb') : '#000000');
            l.emissiveIntensity = i === step ? 1.75 : enabled ? 1.04 : 0;
            return;
          }
          item.material.color.set(enabled ? (voice === 0 ? colours.silver : colours.green) : '#101414');
          item.material.emissive.set(i === step ? '#b1ff62' : enabled && voice === 1 ? '#3f861f' : '#080a0a');
          item.material.emissiveIntensity = i === step ? 1.12 : enabled ? 0.5 : 0;
        })
      );
    },
    flash(note, bank = 0) {
      const key = piano[bank]?.[note];
      if (!key) return;
      key.mesh.position.y = key.base - 0.016;
      key.material.emissive.set('#4e8e43');
      clearTimeout(key.timer);
      key.timer = setTimeout(() => {
        key.mesh.position.y = key.base;
        key.material.emissive.set('#000000');
      }, 160);
    },
    effect(name, value) {
      knobValues[name] = value;
      knobs[name].rotation.y = (value - 0.5) * Math.PI * 1.55;
    },
    editState({ bar, pitches, volume, random }) {
      editBar = bar;
      barLabel.change(bar ? 'B' : 'A');
      for (let v = 0; v < 2; v++) {
        const key = 'volume' + v;
        knobValues[key] = volume[v];
        knobs[key].rotation.y = (volume[v] - 0.5) * Math.PI * 1.55;
        randomValues[v] = random[v];
        randomLabels[v].change('R' + Math.round(random[v] * 100));
        for (let i = 0; i < 8; i++) {
          const n = pitches[v][i];
          pitchValues[v][i] = n;
          boards[v][i].value.change(n > 0 ? '+' + n : String(n));
        }
      }
    },
    playingBar(bar) {
      scope.mesh.userData.playingBar = bar;
    },
    scope(data, now) {
      scope.draw(data, now);
    },
    controls({
      voice,
      auto,
      muted,
      running,
      waves,
      bedEnabled = true,
      bedImported = false,
      bedLevel = 0.38
    }) {
      if (bedLamp) {
        bedLamp.emissive.set(bedEnabled ? '#8bc675' : '#000000');
        bedLamp.emissiveIntensity = bedEnabled ? 0.85 : 0;
      }
      if (bedFileFace) bedFileFace.change(bedImported ? 'SYN' : 'FILE');
      if (knobs.bedLevel) {
        knobValues.bedLevel = bedLevel;
        knobs.bedLevel.rotation.y = (bedLevel - 0.5) * Math.PI * 1.55;
      }
      const flags = { bass: voice === 0, lead: voice === 1, auto, muteBass: muted[0], muteLead: muted[1] };
      for (const [id, item] of Object.entries(pads)) {
        const on = Boolean(flags[id]);
        item.material.color.set(on ? '#93a4ad' : '#a2afb9');
        item.ledMaterial.emissive.set(on ? '#9cf755' : '#000000');
        item.ledMaterial.emissiveIntensity = on ? 0.58 : 0;
      }
      waveLeds.forEach((row, v) =>
        row.forEach((light, i) => {
          light.emissive.set(waves[v] === i ? '#86ff53' : '#000000');
          light.emissiveIntensity = waves[v] === i ? 0.65 : 0;
        })
      );
      lever.rotation.x = running ? 0.38 : -0.37;
    },
    async startXR(xrSession, onEnd) {
      session = xrSession;
      xrRevision++;
      xrPlaced = false;
      positionHit = null;
      mode = 'xr';
      shadow.material.color.set('#ffffff');
      rig.visible = false;
      rig.scale.setScalar(0.43);
      xrSession.addEventListener(
        'end',
        () => {
          xrRevision++;
          hitSource?.cancel();
          anchor?.delete();
          anchor = null;
          hitSource = null;
          localSpace = null;
          positionHit = null;
          session = null;
          setPreview('preview');
          onEnd();
        },
        { once: true }
      );
      xrSession.addEventListener('select', selectXR);
      const viewer = await xrSession.requestReferenceSpace('viewer');
      hitSource = await xrSession.requestHitTestSource({ space: viewer });
      await renderer.xr.setSession(xrSession);
      localSpace = renderer.xr.getReferenceSpace();
    }
  };
}
