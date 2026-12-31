import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// A miniature under glass, not a reconstruction of any vessel in the film.
// Rotate the whole display. In the last view it recedes behind the open sea.
const tau = Math.PI * 2;
type Point = [number, number, number];
const vec = (p: Point) => new T.Vector3(...p);
const lerp = T.MathUtils.lerp;
const surface = (color: number, metalness = 0, roughness = 0.4) =>
  new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide });
function sheet(nx: number, ny: number, point: (u: number, v: number) => Point) {
  const geo = new T.PlaneGeometry(1, 1, nx, ny);
  const position = geo.getAttribute("position");
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) position.setXYZ(j * (nx + 1) + i, ...point(i / nx, j / ny));
  geo.computeVertexNormals();
  return geo;
}

// Assemble each rigid piece by material. The many tiny ropes and hoops need
// only one draw each for the entire model.
function batch(parent: T.Group) {
  const parts = new Map<T.Material, T.BufferGeometry[]>();
  function add(m: T.Material, g: T.BufferGeometry, x = 0, y = 0, z = 0) {
    const list = parts.get(m) ?? [];
    list.push(g.translate(x, y, z));
    parts.set(m, list);
  }
  function rod(m: T.Material, p: Point, q: Point, r: number, r2 = r, sides = 8) {
    const start = vec(p),
      end = vec(q),
      d = end.clone().sub(start);
    const mid = start.lerp(end, 0.5);
    const g = new T.CylinderGeometry(r2, r, d.length(), sides);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()));
    add(m, g, mid.x, mid.y, mid.z);
  }
  function strand(m: T.Material, points: Point[], r: number) {
    const curve = new T.CatmullRomCurve3(points.map(vec));
    add(m, new T.TubeGeometry(curve, Math.max(10, points.length), r, 5));
  }
  function finish() {
    for (const [m, gs] of parts) {
      parent.add(new T.Mesh(mergeGeometries(gs), m));
      for (const g of gs) g.dispose();
    }
    parts.clear();
  }
  return { add, rod, strand, finish };
}

function schooner() {
  const ship = new T.Group();
  const { add, rod, strand, finish } = batch(ship);
  const marine = surface(0x072739, 0.22, 0.33),
    wood = surface(0x713017, 0.06),
    teak = surface(0xba6b33, 0.1);
  const cord = surface(0x382016),
    brass = surface(0xfab854, 0.54, 0.27);
  const red = surface(0xc9240f, 0.1),
    cream = surface(0xffedc4),
    hem = surface(0xb67840);
  // A full transom and a fine bow, with the sheer reflected in the brass strakes.
  function hull(u: number, v: number, side: number): Point {
    const beam = (0.24 * Math.sqrt(Math.max(0, 1 - (u * 1.52 - 0.52) ** 2)) + 0.01) * (1 - 0.18 * u);
    return [
      lerp(-1.04 + 0.18 * (1 - v), 1.16 - 0.37 * (1 - v), u),
      -0.22 + 0.51 * v + 0.125 * Math.pow(Math.abs(2 * u - 1), 3) * v,
      beam * Math.sqrt(v) * side,
    ];
  }
  for (const s of [-1, 1]) {
    add(
      marine,
      sheet(34, 8, (u, v) => hull(u, v, s)),
    );
    for (const v of [0.33, 0.48, 0.76, 0.98]) {
      const points = Array.from({ length: 31 }, (_, i) => hull(i / 30, v, s));
      strand(v === 0.33 ? red : brass, points, v === 0.33 ? 0.022 : 0.012);
    }
    for (let i = 0; i < 11; i++) {
      const [x, y, z] = hull(0.07 + 0.08 * i, 0.644, s);
      rod(brass, [x, y, z], [x, y, z + 0.012 * s], 0.037, 0.035, 14);
      rod(cord, [x, y, z + 0.012 * s], [x, y, z + 0.016 * s], 0.022, 0.022, 12);
    }
    for (let i = 0; i < 19; i++) {
      const [x, y, z] = hull(0.02 + i * 0.053, 1, s);
      rod(teak, [x, y, z], [x, y + 0.055, z], 0.007);
    }
    strand(
      wood,
      Array.from({ length: 23 }, (_, i) => {
        const [x, y, z] = hull(i / 22, 1, s);
        return [x, y + 0.055, z] as Point;
      }),
      0.012,
    );
  }
  add(
    wood,
    sheet(12, 9, (u, v) => hull(0, v, 2 * u - 1)),
  );
  add(
    teak,
    sheet(34, 4, (u, v) => hull(u, 1, 2 * v - 1)),
  );
  add(marine, new T.BoxGeometry(0.37, 0.2, 0.338), -0.785, 0.399);
  add(brass, new T.BoxGeometry(0.405, 0.038, 0.373), -0.79, 0.508);
  for (const z of [-0.173, 0.173])
    for (let q = 0; q < 4; q++) {
      add(cream, new T.BoxGeometry(0.052, 0.073, 0.018), -0.924 + q * 0.087, 0.44, z);
    }
  rod(wood, [0.71, 0.295, 0], [1.45, 0.64, 0], 0.028, 0.01);
  rod(cord, [1, 0.187, 0], [1.45, 0.64, 0], 0.008);
  rod(brass, [1.32, 0.585, 0], [1.45, 0.64, 0], 0.017, 0.009);
  // Cloth panels are doubly curved. The leeches and foot of each panel
  // follow the bulge of the cloth instead of cutting through it.
  function sail(point: (u: number, v: number) => Point, panels: number) {
    add(cream, sheet(16, 12, point));
    for (let i = 0; i <= panels; i++) {
      strand(
        hem,
        Array.from({ length: 11 }, (_, j) => point(i / panels, j / 10)),
        i === 0 || i === panels ? 0.006 : 0.0028,
      );
    }
    for (const v of [0, 1])
      strand(
        hem,
        Array.from({ length: 13 }, (_, j) => point(j / 12, v)),
        0.006,
      );
  }
  for (const [x, h, reach] of [
    [-0.772, 1.52, 0.46],
    [-0.133, 1.957, 0.72],
    [0.589, 1.629, 0.57],
  ]) {
    rod(wood, [x, 0.285, -0.029], [x - 0.048, h, -0.029], 0.025, 0.011);
    for (const z of [-0.195, 0.195]) {
      for (const dx of [-0.11, 0.1]) {
        rod(cord, [x + dx, 0.35, z], [x - 0.032, h * 0.74, 0], 0.0055);
      }
    }
    rod(brass, [x - 0.048, h - 0.035, 0], [x - 0.048, h + 0.013, 0], 0.027, 0.012);
    const length = h > 1.8 ? 0.398 : 0.274;
    add(
      red,
      sheet(18, 3, (u, v) => [
        x - 0.055 - length * u,
        h - 0.016 - 0.118 * v + 0.023 * Math.sin(u * 7) + v * u * 0.044,
        0.043 * Math.sin(9 * u),
      ]),
    );
    const n = h > 1.8 ? 3 : 2;
    const floor = x < -0.7 ? 0.614 : 0.486;
    const step = (h - 0.206 - floor) / n;
    for (let j = 0; j < n; j++) {
      const top = floor + (j + 1) * step,
        w = reach * (1 - j * 0.19);
      const left = x - w * 0.5 - 0.045;
      rod(wood, [left - 0.055, top + 0.009, 0.071], [left + w + 0.041, top + 0.009, -0.071], 0.015, 0.009);
      sail(
        (u, v) => [
          left + w * (u + 0.045 * v + 0.064 * (u - 0.5) * v),
          top - (step - 0.043) * v - 0.038 * Math.sin(u * Math.PI) * v,
          0.102 -
            0.16 * u +
            Math.sin(v * Math.PI) * (0.111 + 0.082 * Math.sin(u * Math.PI)) +
            0.052 * Math.sin(Math.PI * u),
        ],
        4,
      );
    }
  }
  for (const [start, end] of [
    [
      [-0.802, 1.496, 0],
      [-0.181, 1.923, 0],
    ],
    [
      [-0.181, 1.923, 0],
      [0.54, 1.617, 0],
    ],
    [
      [0.54, 1.617, 0],
      [1.45, 0.64, 0],
    ],
    [
      [-1.03, 0.446, 0],
      [-0.803, 1.496, 0],
    ],
  ] as [Point, Point][])
    rod(cord, start, end, 0.006);
  sail(
    (u, v) => [
      0.895 + u * (0.025 + 0.398 * v),
      1.148 - v * (0.664 - u * 0.147),
      0.035 + 0.092 * v * Math.sin(u * Math.PI),
    ],
    3,
  );
  finish();
  return ship;
}

// A transparent continuous profile with a rolled lip. Schlick-like edge
// density and long studio reflections keep the centre transparent and avoid
// a costly transmission pass or blurring the little sails.
function glass() {
  const profile = [
    [0, -2.337],
    [0.96, -2.402],
    [1.185, -2.422],
    [1.269, -2.402],
    [1.346, -2.331],
    [1.387, -2.244],
    [1.4, -2.05],
    [1.4, 0.613],
    [1.39, 0.786],
    [1.34, 0.974],
    [1.24, 1.15],
    [1.075, 1.304],
    [0.88, 1.428],
    [0.634, 1.529],
    [0.49, 1.622],
    [0.435, 1.722],
    [0.421, 1.81],
    [0.381, 2.528],
    [0.424, 2.573],
    [0.44, 2.627],
    [0.44, 2.755],
    [0.421, 2.805],
    [0.381, 2.835],
    [0.34, 2.835],
    [0.316, 2.812],
    [0.307, 2.768],
    [0.342, 1.786],
  ];
  const geom = new T.LatheGeometry(
    profile.map(([r, x]) => new T.Vector2(r, x)),
    112,
  ).rotateZ(-tau / 4);
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
      varying vec3 n;
      varying vec3 v;
      varying vec3 p;
      void main(){
        p=position;
        n=normalMatrix*normal;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        v=-mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      varying vec3 n;
      varying vec3 v;
      varying vec3 p;
      float band(float a,float b,float w){
        return smoothstep(a-w,a+w,b);
      }
      void main(){
        vec3 N=normalize(n),V=normalize(v);
        float ripples=sin(p.x*19.+p.y*6.)*.0025+sin(7.*p.x-3.*p.z)*.004;
        vec3 R=reflect(-V,N);
        float d=abs(dot(N,V));
        float e=pow(1.-d,2.8);
        float edge=pow(1.-d,9.);
        float line=R.y+.018*sin(p.x*2.)+ripples;
        float window=(band(.704,line,.032)-band(.888,line,.021))*(1.-band(-.21,R.x,.026));
        float secondary=(band(.82,line,.012)-band(.858,line,.016))*(1.-band(.94,R.x,.1));
        float film=(1.-band(.05,abs(line+.78),.02))*band(-.22,R.x,.085);
        float glow=pow(max(0.,dot(R,normalize(vec3(-.72,.47,.44)))),18.);
        float b=window*.47+secondary*.36+film*.21+glow*.46;
        float lip=smoothstep(2.545,2.672,p.x)+1.-smoothstep(-2.436,-2.29,p.x);
        vec3 tint=mix(vec3(.24,.62,.65),vec3(.39,.91,.94),min(1.,e+lip*.37));
        vec3 colour=mix(tint,vec3(.92,1.,1.),min(1.,edge+b*2.7));
        float alpha=.044+e*.57+edge*.4+b+lip*.145;
        if(!gl_FrontFacing){alpha=.032+e*.46+edge*.26+b*.12+lip*.084;}
        gl_FragColor=vec4(colour,min(.98,alpha));
      }`,
  });
  const shell = new T.Mesh(geom, material);
  shell.renderOrder = 4;
  return shell;
}

function grain(cork: boolean) {
  const page = document.createElement("canvas");
  page.width = 512;
  page.height = 256;
  const c = page.getContext("2d");
  if (!c) throw Error("No 2D context for the stand");
  let seed = 217;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  c.fillStyle = cork ? "#c88446" : "#762b15";
  c.fillRect(0, 0, page.width, page.height);
  if (!cork) {
    for (let i = 0; i < 242; i++) {
      c.lineWidth = 0.4 + random() * 3;
      c.strokeStyle = i % 3 ? "#42150868" : "#c26c2945";
      c.beginPath();
      const y = random() * 256;
      c.moveTo(0, y);
      c.bezierCurveTo(180, y + 21 * random(), 235, y - random() * 26, 512, y + 4);
      c.stroke();
    }
  }
  for (let i = 0; i < (cork ? 4200 : 1950); i++) {
    c.fillStyle = i % 2 ? "#ffe19973" : "#2f0f09a6";
    c.fillRect(512 * random(), 256 * random(), random() * 7 + 1, 0.6 + random() * 2);
  }
  const map = new T.CanvasTexture(page);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

function display(wood: T.Texture, bark: T.Texture) {
  const stand = new T.Group(),
    stopper = new T.Group();
  const brass = surface(0xe8a95b, 0.78, 0.26),
    dark = surface(0x35170f, 0.3),
    patina = surface(0x194248, 0.35);
  const oak = new T.MeshStandardMaterial({ map: wood, color: 0xdfbe9b, roughness: 0.46, metalness: 0.18 });
  const cork = new T.MeshStandardMaterial({ map: bark, roughness: 0.73 });
  const base = new T.Group();
  stand.add(base);
  const { add, rod, finish } = batch(base);
  const center = -0.657;
  // Hardwood plinth with brass feet, rope collar and inlaid compass.
  const box = (m: T.Material, w: number, h: number, d: number, r: number, y: number) => {
    add(m, new RoundedBoxGeometry(w, h, d, 2, r), center, y);
  };
  box(oak, 4.14, 0.253, 1.87, 0.083, -1.796);
  box(dark, 4.235, 0.093, 1.936, 0.041, -1.93);
  box(patina, 4.12, 0.134, 1.855, 0.032, -1.8);
  box(brass, 4.156, 0.027, 1.9, 0.012, -1.86);
  box(brass, 4.157, 0.034, 1.909, 0.015, -1.715);
  box(oak, 4.009, 0.095, 1.799, 0.041, -1.666);
  box(dark, 3.588, 0.095, 1.29, 0.04, -1.657);
  box(brass, 3.354, 0.088, 1.134, 0.038, -1.65);
  box(patina, 3.319, 0.093, 1.101, 0.039, -1.647);
  for (const x of [-2.025, 0.615]) {
    add(dark, new RoundedBoxGeometry(0.437, 0.121, 1.53, 2, 0.056), x, -1.57);
    add(brass, new RoundedBoxGeometry(0.422, 0.052, 1.515, 2, 0.025), x, -1.519);
    add(oak, new RoundedBoxGeometry(0.378, 0.058, 1.464, 2, 0.026), x, -1.483);
  }
  // RoundedBoxGeometry is unindexed. Keep these profiles apart from rings.
  finish();
  for (const x of [-2.025, 0.615]) {
    for (const z of [-0.676, 0.676]) {
      add(brass, new T.CylinderGeometry(0.151, 0.128, 0.116, 34), x, -2.019, z);
      add(dark, new T.CylinderGeometry(0.139, 0.15, 0.035, 32), x, -2.081, z);
    }
    const arch = new T.Shape();
    arch.moveTo(-1.064, 1.614);
    arch.lineTo(1.064, 1.614);
    arch.bezierCurveTo(0.56, 1.229, 1.31, 1.194, 1.187, 0.791);
    arch.absarc(0, 0, 1.427, 0.588, Math.PI - 0.588, false);
    arch.bezierCurveTo(-1.31, 1.194, -0.56, 1.229, -1.064, 1.614);
    const support = new T.ExtrudeGeometry(arch, {
      depth: 0.168,
      bevelSize: 0.038,
      bevelThickness: 0.03,
      bevelSegments: 3,
      curveSegments: 26,
    })
      .rotateZ(Math.PI)
      .rotateY(tau / 4);
    add(oak, support, x - 0.084, 0);
    for (const s of [-1, 1]) {
      add(
        brass,
        new T.TorusGeometry(1.417, 0.031, 7, 48, Math.PI - 1.153).rotateZ(Math.PI + 0.577).rotateY(tau / 4),
        x + s * 0.094,
        0,
      );
      rod(brass, [x, -0.892, s * 1.032], [x, -0.839, s * 1.206], 0.072, 0.067, 16);
    }
  }
  const collar = surface(0xae6c2e, 0.22, 0.57);
  finish();
  const hoops = batch(stand);
  for (const x of [-2.136, 0.703, 1.842, 2.46, 2.556, 2.803]) {
    const r = x < 1 ? 1.402 : x < 2 ? 0.419 : x > 2.5 ? 0.415 : 0.395;
    hoops.add(brass, new T.TorusGeometry(r, 0.014, 8, 90).rotateY(tau / 4), x, 0);
  }
  for (let i = 0; i < 11; i++) {
    const x = 1.899 + i * 0.046;
    hoops.add(
      i % 4 ? collar : brass,
      new T.TorusGeometry(0.428 - i * 0.0021, 0.031, 8, 58).rotateY(tau / 4),
      x,
      0,
    );
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8;
    rod(
      brass,
      [center, -1.598, 0],
      [center + Math.cos(a) * (i % 2 ? 0.207 : 0.481), -1.598, Math.sin(a) * (i % 2 ? 0.207 : 0.481)],
      0.047,
      0.001,
      4,
    );
  }
  rod(brass, [center, -1.79, 0.925], [center, -1.79, 0.972], 0.161, 0.161, 42);
  rod(patina, [center, -1.79, 0.972], [center, -1.79, 0.981], 0.133, 0.133, 42);
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8;
    rod(
      brass,
      [center, -1.79, 0.982],
      [center + Math.cos(a) * (i % 2 ? 0.084 : 0.119), -1.79 + Math.sin(a) * (i % 2 ? 0.084 : 0.119), 0.982],
      0.031,
      0.002,
      5,
    );
  }
  finish();
  hoops.finish();
  stand.add(glass());
  const cap = batch(stopper);
  cap.add(cork, new T.CylinderGeometry(0.367, 0.306, 0.655, 64).rotateZ(-tau / 4));
  for (const x of [0.165, 0.274])
    cap.add(dark, new T.TorusGeometry(0.366, 0.009, 6, 56).rotateY(tau / 4), x, 0);
  cap.add(brass, new T.TorusGeometry(0.335, 0.009, 6, 56).rotateY(tau / 4), 0.334, 0);
  cap.finish();
  return { stand, stopper, base };
}

// A single, closed wave surface. Its cross section follows the lower wall
// while captive, then broadens into the shoal beneath the departing boat.
function ocean() {
  const columns = 112,
    rows = 48,
    bottomRows = 16;
  const g = sheet(columns, rows + bottomRows, () => [0, 0, 0]);
  const position = g.getAttribute("position");
  const paint = new T.BufferAttribute(new Float32Array(position.count * 3), 3);
  g.setAttribute("color", paint);
  const sea = new T.Mesh(
    g,
    new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.18, roughness: 0.32, side: T.DoubleSide }),
  );
  sea.frustumCulled = false;
  const depths = new T.Color(0x012436),
    crest = new T.Color(0x028c97),
    foam = new T.Color(0xeeffe9);
  const tone = new T.Color();
  // Radius just inside the glass at each point along the axis. The first
  // few rings follow the indentation where the bottle is blown.
  const contour = [
    [-2.397, 0.506],
    [-2.375, 0.954],
    [-2.355, 1.205],
    [-2.277, 1.307],
    [-2.043, 1.359],
    [0.613, 1.359],
    [0.873, 1.33],
    [1.108, 1.22],
    [1.259, 1.075],
    [1.397, 0.862],
    [1.499, 0.609],
  ];
  const rings = Array.from({ length: columns + 1 }, (_, i) => {
    const u = i / columns;
    const x = lerp(contour[0][0], 1.499, u);
    let next = 1;
    while (next < contour.length - 1 && contour[next][0] < x) next++;
    const [xa, a] = contour[next - 1],
      [xb, b] = contour[next];
    const radius = lerp(a, b, (x - xa) / (xb - xa));
    const shore = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u * 2 - 1), 2)));
    return { x, radius, shore };
  });
  const col = columns + 1;
  function pose(clock: number, escape: number, storm: number) {
    const wave = lerp(0.066, 0.159, storm);
    for (let i = 0; i < rings.length; i++) {
      const { x, radius, shore } = rings[i];
      const px = lerp(x, x - 0.21, escape);

      const along = x * 6.46 + clock;
      const cap = -0.631 + wave * Math.sin(along) * 0.35 * shore;
      const width = lerp(Math.sqrt(Math.max(0, radius * radius - cap * cap)), shore * 1.22, escape);
      for (let j = 0; j <= rows; j++) {
        const fraction = (2 * j) / rows - 1;
        const z = width * fraction;
        const edge = 1 - Math.pow(fraction, 8);
        const lobe = along + z * 2 + Math.sin(z * 7 + clock);
        const ripple = Math.cos(z * 17 + x * 8 + clock * 2) * 0.094 + Math.sin(z * 30 - x * 11) * 0.047;
        const height =
          (Math.cos(lobe) * 0.76 +
            Math.sin(2 * lobe) * 0.213 +
            Math.sin(4 * x - 4.9 * z + clock) * 0.5 +
            ripple) *
          shore;
        const y = cap + wave * height * edge;
        const index = i + j * col;
        const shade = T.MathUtils.clamp(height * 0.51 + 0.33, 0.09, 0.939);
        const fleck = 0.5 + 0.5 * Math.sin(52 * x + 43 * z + Math.sin(81 * z));
        const white = T.MathUtils.smoothstep(height + Math.abs(ripple) * 2.34 + fleck * 0.21, 0.92, 1.42);
        tone.copy(depths).lerp(crest, shade).lerp(foam, white);
        position.setXYZ(index, px, y, z);
        paint.setXYZ(index, tone.r, tone.g, tone.b);
      }
      const theta = Math.atan2(width, -cap);
      for (let j = 1; j <= bottomRows; j++) {
        const fraction = 1 - (2 * j) / bottomRows;
        const index = i + (j + rows) * col;
        const z = lerp(Math.sin(fraction * theta) * radius, width * fraction, escape);
        const y = lerp(
          -Math.max(-cap, radius * Math.cos(fraction * theta)),
          cap - 0.317 * shore * Math.sqrt(1 - fraction * fraction),
          escape,
        );
        const t = Math.abs(fraction);
        const swell = 0.057 * Math.sin(8 * x + t * 31 + clock) + 0.05 * Math.cos(21 * x - t * 14 + clock);
        tone.copy(depths).lerp(crest, Math.max(0, 0.15 + 0.44 * t * t + swell));
        position.setXYZ(index, px, y, z);
        paint.setXYZ(index, tone.r, tone.g, tone.b);
      }
    }
    position.needsUpdate = paint.needsUpdate = true;
    g.computeVertexNormals();
  }
  return { sea, pose };
}
export function mountVessel(canvas: HTMLCanvasElement, onLost: () => void) {
  const wood = grain(false),
    bark = grain(true);
  const { stand, stopper, base } = display(wood, bark);
  const ship = schooner();
  const waves = ocean();
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(26, 1, 0.1, 65);
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.025;
  const room = new RoomEnvironment(),
    generator = new T.PMREMGenerator(renderer);
  const studio = generator.fromScene(room, 0.04, 0.1, 100, { size: 64 });
  room.dispose();
  generator.dispose();
  scene.environment = studio.texture;
  scene.environmentIntensity = 0.61;
  const world = new T.Group();
  scene.add(world);
  world.add(stand, ship, waves.sea, stopper);
  function light(color: number, power: number, x: number, y: number, z: number) {
    const l = new T.DirectionalLight(color, power);
    l.position.set(x, y, z);
    scene.add(l);
  }
  light(0xffdda8, 3.54, -4, 4, 4);
  light(0x9bd5ff, 1.67, 4, 3, 2);
  light(0xa6e7ff, 4.35, -2, 3, -4);
  light(0xffc073, 2.1, 4, 2, -3);
  camera.position.z = 12;
  const poses = [
    { yaw: 0.17, pitch: 0.164, storm: 1, open: 0, zoom: 1 },
    { yaw: -0.901, pitch: 0.243, storm: 0, open: 0, zoom: 0.976 },
    { yaw: 0.088, pitch: 0.181, storm: 0, open: 1, zoom: 1.04 },
  ];
  const state = { ...poses[0] };
  let frame = 0,
    active = 0,
    alive = true,
    clock = 0;
  let previousClock = -1,
    previousOpen = -1,
    previousStorm = -1;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const smooth = T.MathUtils.smoothstep;
  const port = new T.Vector3(0.797, -0.83, 0.148);
  const floatingCork = new T.Vector3(-1.185, -0.823, 0.631);
  function paint() {
    if (!alive || document.hidden) return;
    const { yaw, pitch, storm, open, zoom } = state;
    const release = smooth(open, 0.21, 0.9),
      pop = smooth(open, 0, 0.33);
    const arc = Math.sin(pop * Math.PI);
    const shrink = smooth(open, 0.09, 0.38);
    const unfold = smooth(open, 0.62, 1);
    const scale = 1 - 0.627 * release - 0.033 * unfold;
    const through = smooth(open, 0.25, 0.619);
    world.rotation.set(pitch, yaw, 0, "XYZ");
    stand.position.set(
      -1.794 * release + 0.037 * unfold,
      0.627 * release - 1.181 * unfold,
      -2.61 * release + 1.91 * unfold,
    );
    const sink = smooth(open, 0.56, 0.831);
    base.visible = sink < 1;
    base.position.y = -1.783 * sink;
    base.scale.set(1 - sink, 1 - sink, 1 - sink);
    stand.scale.setScalar(scale);
    stand.rotation.set(0, 0.224 * release - 0.334 * unfold, 0.275 * unfold);
    stopper.scale.setScalar(scale + 0.16 * unfold);
    stopper.position.set(2.862 * scale + pop * 0.672, arc * 0.862 - pop * pop * 1.054, -0.057);
    stopper.position.applyQuaternion(stand.quaternion).add(stand.position);
    stopper.rotation.set(0, release * 0.442, 1.82 * pop + unfold * 1.115);
    stopper.position.lerp(floatingCork, unfold);
    // A magical change of scale lets the rigging pass through the neck.
    // Constrain the boat to the bottle's axis until the last spar is clear.
    ship.rotation.set(
      0.025 + storm * 0.254,
      -unfold * 0.34 + release * 0.224 * (1 - unfold),
      -0.143 * storm + 0.04 * unfold + 0.041 * Math.sin(clock),
    );
    const sx = lerp(-0.576, 3.686, through) * scale;
    ship.position.set(sx, lerp(-0.577, -0.095, shrink) * scale + 0.035 * Math.sin(clock), 0);
    ship.position.applyQuaternion(stand.quaternion).add(stand.position);
    ship.position.lerp(port, unfold);
    ship.scale.setScalar(lerp(scale * (0.926 - 0.787 * shrink), 1.42, unfold));
    const water = 1 - smooth(open, 0.26, 0.56);
    const rise = smooth(open, 0.6, 0.988);
    waves.sea.visible = water > 0 || rise > 0;
    if (water > 0) {
      waves.sea.position.copy(stand.position);
      waves.sea.rotation.copy(stand.rotation);
      waves.sea.scale.set(scale, scale * water, scale * water);
      waves.sea.position.y -= scale * (1 - water);
    } else {
      waves.sea.rotation.set(0, 0, 0);
      waves.sea.position.set(0.901 * rise, -0.21 * rise, 0.15 * rise);
      waves.sea.scale.set(1.46 * rise, 1.04 * rise, 1.098 * rise);
    }
    if (clock !== previousClock || open !== previousOpen || storm !== previousStorm) {
      waves.pose(clock, water > 0 ? 0 : 1, storm);
      previousClock = clock;
      previousOpen = open;
      previousStorm = storm;
    }
    world.position.set(-0.173 * Math.cos(yaw) + 0.138 * release, 0.345 - 0.674 * release, 0.15);
    camera.zoom = 1.19 * zoom * Math.min(1, camera.aspect / 1.53);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!alive || !w || !h) return;
    camera.aspect = w / h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75, 1300 / Math.max(w, h)));
    renderer.setSize(w, h, false);
    paint();
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }
  function move(degrees: number, immediate: boolean) {
    if (!alive || !Number.isFinite(degrees)) return;
    stop();
    const target = poses[active],
      start = { ...state },
      time = performance.now(),
      from = clock;
    const angle = target.yaw + T.MathUtils.degToRad(degrees) - start.yaw;
    const delta = Math.atan2(Math.sin(angle), Math.cos(angle));
    const duration =
      immediate || document.hidden || reduce.matches ? 0 : start.open !== target.open ? 1810 : 880;
    function tick(now: number) {
      if (!alive) return;
      const t = duration ? T.MathUtils.clamp((now - time) / duration, 0, 1) : 1;
      const ease = T.MathUtils.smootherstep(t, 0, 1);
      state.yaw = start.yaw + delta * ease;
      state.pitch = lerp(start.pitch, target.pitch, ease);
      state.open = lerp(start.open, target.open, t);
      state.zoom = lerp(start.zoom, target.zoom, ease);
      state.storm = lerp(start.storm, target.storm, ease);
      clock = duration ? from + (tau - (from % tau)) * ease : 0;
      paint();
      frame = t < 1 ? requestAnimationFrame(tick) : 0;
    }
    if (!duration) tick(time);
    else if (
      Math.abs(delta) > 0.0001 ||
      target.open !== start.open ||
      target.storm !== start.storm ||
      target.pitch !== start.pitch
    )
      frame = requestAnimationFrame(tick);
  }
  function focus(index: number, immediate = false) {
    if (!Number.isInteger(index) || !poses[index]) return;
    active = index;
    move(0, immediate);
  }
  function settle() {
    move(0, true);
  }
  const observer = new ResizeObserver(resize);
  function dispose() {
    if (!alive) return;
    alive = false;
    observer.disconnect();
    stop();
    canvas.removeEventListener("webglcontextlost", lost);
    document.removeEventListener("visibilitychange", settle);
    reduce.removeEventListener("change", settle);
    const materials = new Set<T.Material>();
    world.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        materials.add(o.material);
      }
    });
    for (const m of materials) m.dispose();
    bark.dispose();
    wood.dispose();
    studio.dispose();
    renderer.dispose();
  }
  function lost() {
    dispose();
    onLost();
  }
  canvas.addEventListener("webglcontextlost", lost);
  document.addEventListener("visibilitychange", settle);
  reduce.addEventListener("change", settle);
  observer.observe(canvas);
  resize();
  return { focus, turn: move, dispose };
}
