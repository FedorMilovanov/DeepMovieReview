import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const tau = Math.PI * 2;

// Original label artwork. The optical assembly on its reverse stands for the
// absent audience. Neither the label nor the lens describes a film prop.
function enamel() {
  const page = document.createElement("canvas");
  page.width = 2048;
  page.height = 896;
  const c = page.getContext("2d");
  if (!c) throw Error("No 2D context for the kitchen illustration");
  const cream = "#ffe4af",
    ink = "#391c18",
    gold = "#de9340",
    green = "#045256";
  const path = (d: string, fill: string, outline?: string, width = 4) => {
    const p = new Path2D(d);
    c.fillStyle = fill;
    c.fill(p, "evenodd");
    if (outline) {
      c.lineWidth = width;
      c.strokeStyle = outline;
      c.stroke(p);
    }
  };
  const oval = (x: number, y: number, a: number, b: number, colour: string) => {
    c.fillStyle = colour;
    c.beginPath();
    c.ellipse(x, y, a, b, 0, 0, tau);
    c.fill();
  };
  c.translate(1024, 0);
  c.fillStyle = green;
  c.fillRect(-1024, 0, 2048, 896);
  // Alternate broad rays with fine hairlines as in a two-colour screen print.
  c.save();
  c.translate(0, 480);
  for (let n = 0; n < 52; n++) {
    c.rotate(tau / 52);
    path("M0 0 L-32 -1200 H32 Z M0 0 L45 -1200 H51 Z", "#14777a");
  }
  c.restore();
  for (const [y, h] of [
    [0, 26],
    [34, 6],
    [856, 6],
    [870, 26],
  ]) {
    c.fillStyle = cream;
    c.fillRect(-1024, y, 2048, h);
  }
  for (const x of [-512, 512]) {
    c.save();
    c.translate(x, 440);
    c.scale(0.83, 1);
    for (const k of [-170, 0, 170]) {
      c.save();
      c.translate(0, k);
      path("M0 -68Q3 0 62 0 Q0 3 0 68 Q-3 0 -62 0 Q0 -3 0 -68", cream);
      oval(0, 0, 7, 9, green);
      c.restore();
    }
    c.restore();
  }
  oval(0, 452, 355, 380, ink);
  oval(0, 452, 349, 374, cream);
  oval(0, 452, 331, 356, gold);
  oval(0, 452, 323, 348, cream);
  c.save();
  c.translate(-6, 518);
  // Botanical vignette of a cacao pod and the seeds in its cut half.
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    for (const turn of [-0.64, 0.52, 0.62]) {
      c.rotate(turn);
      path("M-12 44 Q133 -94 299 0 Q247 -2 205 33 Q90 106 -12 44", green, cream, 5);
      path("M5 38 Q161 -5 280 -3 Q90 18 5 38", "#72ae90");
      for (let j = 77; j < 230; j += 38)
        path(`M${j} ${35 - j * 0.15} l39 -39 l-28 37 l49 12 l-56 -8`, "#76b492");
    }
    c.restore();
  }
  c.rotate(-0.64);
  path("M-21 -48 Q0 -120 49 -151 L85 -140 Q18 -113 11 -43", green, ink, 5);
  path(
    "M8 238 C-11 236 -36 196 -64 171 C-193 68 -140 -80 -37 -105 C-15 -113 -9 -107 0 -104 C20 -112 40 -109 61 -98 C155 -50 171 78 66 174 C36 202 20 238 8 238",
    gold,
    ink,
    7,
  );
  path(
    "M-42 -94 C-131 -54 -139 81 -34 179 C-119 61 -108 -46 -42 -94 M-8 -95 C-88 -61 -58 131 -5 199 C-36 107 -50 -34 -8 -95 M9 -94 C54 -17 22 161 11 213 C71 98 75 -80 9 -94 M50 -82 Q177 5 42 167 Q207 26 50 -82",
    "#813223",
  );
  path("M48 -47 Q80 19 41 114 Q112 -5 48 -47 M-65 -43 Q-96 30 -47 111 Q-69 41 -65 -43", cream);
  c.rotate(0.64);
  c.translate(-86, 92);
  c.rotate(0.83);
  path("M-74 41 C-161 -168 144 -177 80 36 Q53 126 7 164 Q-38 131 -74 41", gold, ink, 7);
  path("M-65 9 C-76 -135 100 -113 67 15 Q47 105 7 141 Q-45 82 -65 9", cream, ink, 5);
  for (let i = 0; i < 4; i++)
    for (const side of [-1, 1]) {
      c.save();
      c.translate(side * (27 - 2 * i), i * 42 - 48);
      c.rotate(side * 0.57);
      oval(0, 0, 22 - i * 2, 22, ink);
      oval(-3, -4, 16 - i * 2, 15, "#895037");
      oval(-9, -7, 4, 8, gold);
      c.restore();
    }
  c.restore();
  // Draw the five letterforms directly so the lettering does not depend on
  // fonts, network state, operating system or a late font swap.
  path("M-392 152 Q0 64 392 152 L370 251 L392 355 Q0 294 -392 355 L-370 251 Z", ink, cream, 9);
  const K = "M0 0 H33 V58 L72 0 H107 L60 66 L107 134 H69 L33 78 V134 H0 Z";
  const A = "M-2 134 L34 0 H73 L109 134 H75 L68 106 H37 L30 134 Z M42 81 H64 L53 32 Z";
  const O =
    "M54 -3 C126 -3 126 137 54 137 C-17 137 -17 -3 54 -3 M54 25 C24 25 24 109 54 109 C84 109 84 25 54 25";
  [K, A, K, A, O].forEach((glyph, i) => {
    const x = (i - 2) * 128;
    c.save();
    c.translate(x, 151 + x * x * 0.00023);
    c.rotate(x * 0.00048);
    c.translate(-53, 0);
    path(glyph, cream);
    c.restore();
  });
  for (const x of [-330, 330]) oval(x, 241, 10, 12, gold);
  // Small stable flecks soften the printed areas in oblique light.
  let seed = 105;
  const next = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 16800; i++) {
    c.fillStyle = i % 2 ? "#39120b38" : "#fff7dd3e";
    c.fillRect(2048 * next() - 1024, 896 * next(), 1.1 + next(), 1.5);
  }
  const map = new T.CanvasTexture(page);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// The glass reflects a pair of tall studio windows. The colour of the coating
// shifts across both reflections. Behind it the aperture remains dark.
function lensMap() {
  const page = document.createElement("canvas");
  page.width = page.height = 384;
  const c = page.getContext("2d");
  if (!c) throw Error("No 2D context for the lens");
  const shade = c.createRadialGradient(195, 203, 12, 192, 192, 201);
  shade.addColorStop(0, "#02050d");
  shade.addColorStop(0.4, "#0a0a1c");
  shade.addColorStop(0.56, "#142643");
  shade.addColorStop(0.58, "#050d23");
  shade.addColorStop(0.65, "#195269");
  shade.addColorStop(0.73, "#121632");
  shade.addColorStop(0.86, "#123650");
  shade.addColorStop(0.99, "#040619");
  c.fillStyle = shade;
  c.fillRect(0, 0, 384, 384);
  const flash = (x: number, y: number, r: number, tone: string) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, tone);
    g.addColorStop(1, "#00000000");
    c.fillStyle = g;
    c.fillRect(0, 0, 384, 384);
  };
  c.globalCompositeOperation = "lighter";
  flash(93, 92, 139, "#398cc2");
  flash(116, 84, 105, "#4cbaba");
  flash(293, 311, 120, "#7c3d6c");
  flash(229, 234, 50, "#523a60");
  c.fillStyle = "#c7f5ffbf";
  c.fill(new Path2D("M53 150 Q63 86 135 51 L140 99 Q110 107 93 141 Z M146 46 L193 39 L186 82 L151 95 Z"));
  c.fillStyle = "#ef996dc4";
  c.fill(new Path2D("M208 339 Q315 329 345 206 Q308 303 208 339"));
  c.fillStyle = "#ccffaa68";
  c.beginPath();
  c.ellipse(255, 244, 10, 14, 1.22, 0, tau);
  c.fill();
  const map = new T.CanvasTexture(page);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

// Ceramic darkens where the cup meets its saucer and in the tight curve of
// the foot. The bevel profiles and this occlusion travel with the model.
function glaze(g: T.LatheGeometry, shading: (r: number, h: number) => number) {
  const vertices = g.getAttribute("position");
  const rgb = new Float32Array(3 * vertices.count);
  for (let i = 0; i < vertices.count; i++) {
    const r = Math.hypot(vertices.getX(i), vertices.getZ(i));
    const k = shading(r, vertices.getY(i));
    rgb[3 * i] = k;
    rgb[3 * i + 1] = k ** 1.25;
    rgb[3 * i + 2] = k ** 1.7;
  }
  g.setAttribute("color", new T.BufferAttribute(rgb, 3));
  return g;
}

function cocoaMap() {
  const page = document.createElement("canvas");
  page.width = page.height = 384;
  const c = page.getContext("2d");
  if (!c) throw Error("No 2D context for the drink");
  c.translate(192, 192);
  const brown = c.createRadialGradient(-23, -28, 50, 0, 0, 192);
  brown.addColorStop(0, "#56230f");
  brown.addColorStop(0.83, "#381e0c");
  brown.addColorStop(0.88, "#723619");
  brown.addColorStop(0.97, "#d5985c");
  brown.addColorStop(1, "#763614");
  c.fillStyle = brown;
  c.fillRect(-192, -192, 384, 384);
  for (let i = 0; i < 8; i++) {
    c.rotate(0.18);
    c.strokeStyle = "#edb98120";
    c.lineWidth = 0.85 + i * 0.35;
    c.beginPath();
    c.moveTo(-128, 80);
    c.bezierCurveTo(-172, -104, 63, -157, 106, -46);
    c.bezierCurveTo(144, 26, 27, 118, -38, 55);
    c.stroke();
  }
  for (let j = 0; j < 800; j++) {
    const r = 174 + 7 * Math.sin(2.4 * j) + 4 * Math.cos(23.4 * j);
    const size = 2.7 + 1.5 * Math.sin(3.21 * j);
    c.rotate(2.02);
    c.beginPath();
    c.arc(r, 0, size, 0, tau);
    c.fillStyle = j % 3 ? "#c38648" : "#6c2d0b";
    c.fill();
    c.beginPath();
    c.arc(r - 1, -1, size * 0.59, 0, tau);
    c.fillStyle = "#f8ce90";
    c.fill();
  }
  const map = new T.CanvasTexture(page);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

export function mountKitchen(canvas: HTMLCanvasElement, onLost: () => void) {
  const artwork = enamel(),
    reflection = lensMap(),
    drink = cocoaMap();
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(26, 1, 0.1, 42);
  camera.position.z = 10;
  const model = new T.Group();
  scene.add(model);

  const environment = new RoomEnvironment();
  const generator = new T.PMREMGenerator(renderer);
  const studio = generator.fromScene(environment, 0.04, 0.1, 100, { size: 64 });
  environment.dispose();
  generator.dispose();
  scene.environment = studio.texture;
  scene.environmentIntensity = 0.68;
  function light(color: number, power: number, x: number, y: number, z: number) {
    const l = new T.DirectionalLight(color, power);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  }
  light(0xffdfa9, 3.3, -4, 4, 4);
  light(0x9bc7fa, 1.33, 4, 2, 2);
  light(0xffb069, 4.4, 3, 5, -4);
  const fill = light(0xffebce, 0.1, 3.8, 1, 6);

  const mat = (color: number, metalness = 0, roughness = 0.38) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const gold = mat(0xe4b165, 0.86, 0.27),
    copper = mat(0x9f532a, 0.74, 0.34),
    shadow = mat(0x1e1211, 0.32, 0.61);
  const steel = mat(0xb7b9b4, 0.91, 0.32),
    iron = mat(0x13181f, 0.75, 0.32),
    green = mat(0x034446, 0.3, 0.28);
  const ivory = mat(0xffddaa, 0.04, 0.23),
    chocolate = mat(0x3f1c0c, 0.04, 0.19);
  const porcelain = mat(0xffdfac, 0.055, 0.26);
  porcelain.vertexColors = true;
  const lithograph = new T.MeshStandardMaterial({ map: artwork, metalness: 0.18, roughness: 0.36 });
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  function add(m: T.Material, g: T.BufferGeometry, x: number, y: number, z = 0) {
    const list = batches.get(m) ?? [];
    list.push(g.translate(x, y, z));
    batches.set(m, list);
  }
  const cylinder = (r: number, h: number) => new T.CylinderGeometry(r, r, h, 72);
  const ring = (r: number, thick: number) => new T.TorusGeometry(r, thick, 8, 84).rotateX(-tau / 4);
  const lathe = (points: [number, number][]) =>
    new T.LatheGeometry(
      points.map(([r, y]) => new T.Vector2(r, y)),
      88,
    );
  const tin = -0.955,
    cup = 0.98;
  // Enamel tray with rolled edge. Formed rings and lid cast narrow occlusion
  // lines into the polished surfaces without a per-frame shadow pass.
  const tray = (geometry: T.BufferGeometry) => geometry.scale(1, 1, 0.575);
  const trayEnamel = mat(0x042427, 0.53, 0.42);
  trayEnamel.envMapIntensity = 0.32;
  add(
    trayEnamel,
    tray(
      lathe([
        [0, -0.145],
        [1.98, -0.145],
        [2.12, -0.125],
        [2.23, -0.032],
        [2.25, 0.04],
        [2.23, 0.075],
        [2.19, 0.074],
        [2.15, 0.036],
        [2.06, 0],
        [0, 0],
      ]),
    ),
    0,
    0,
  );
  add(gold, tray(ring(2.218, 0.027)), 0, 0.074);
  add(copper, tray(ring(2.157, 0.013)), 0, -0.088);
  add(shadow, tray(ring(1.97, 0.018)), 0, -0.14);
  // Two soft contact shadows on the tray, baked in local coordinates.
  const bits = new Uint8Array(128 * 128 * 4);
  for (let i = 0; i < bits.length / 4; i++) {
    const d = Math.hypot((i % 128) - 63.5, Math.floor(i / 128) - 63.5) / 64;
    bits[4 * i + 3] = Math.round(230 * (1 - T.MathUtils.smoothstep(d, 0.52, 0.99)));
  }
  const occlusion = new T.DataTexture(bits, 128, 128);
  occlusion.needsUpdate = true;
  occlusion.magFilter = occlusion.minFilter = T.LinearFilter;
  const dark = new T.MeshBasicMaterial({ map: occlusion, transparent: true, depthWrite: false });
  for (const [x, r] of [
    [cup, 1.04],
    [tin, 1.24],
  ]) {
    add(dark, new T.PlaneGeometry(2 * r, 2 * r).rotateX(-tau / 4), x, 0.008);
  }
  add(shadow, cylinder(0.924, 0.045), tin, 0.024);
  add(copper, cylinder(0.914, 0.068), tin, 0.07);
  add(lithograph, new T.CylinderGeometry(0.898, 0.898, 2.38, 112, 1, true, Math.PI), tin, 1.291);
  for (const y of [0.103, 2.47]) {
    add(gold, ring(0.898, 0.036), tin, y);
    add(copper, ring(0.894, 0.009), tin, y + (y > 1 ? -0.05 : 0.05));
  }
  add(gold, cylinder(0.927, 0.16), tin, 2.554);
  add(green, cylinder(0.928, 0.105), tin, 2.559);
  add(gold, ring(0.912, 0.027), tin, 2.635);
  add(copper, ring(0.838, 0.014), tin, 2.635);
  add(green, cylinder(0.816, 0.023), tin, 2.64);
  for (const r of [0.731, 0.705, 0.57]) add(gold, ring(r, 0.007), tin, 2.652);
  for (let i = 0; i < 32; i++) {
    const a = (tau * i) / 32;
    add(gold, new T.SphereGeometry(0.014, 6, 4), tin + 0.633 * Math.cos(a), 2.65, 0.633 * Math.sin(a));
  }
  for (const [x, z, r] of [
    [-0.17, 0, 0.24],
    [0.14, 0.085, 0.168],
  ]) {
    add(gold, new T.SphereGeometry(r, 26, 10).scale(0.53, 0.07, 1.46).rotateY(-0.46), tin + x, 2.65, z);
    add(green, new T.SphereGeometry(r, 12, 8).scale(0.047, 0.046, 1.12).rotateY(-0.46), tin + x, 2.664, z);
  }

  // A glazed, footed cup on a matching saucer. Model the walls on both sides
  // of the lip so the high angle reads as porcelain rather than a solid disc.
  add(shadow, cylinder(0.645, 0.02), cup, 0.013);
  add(
    porcelain,
    glaze(
      lathe([
        [0, 0.018],
        [0.624, 0.018],
        [0.72, 0.04],
        [0.86, 0.087],
        [0.96, 0.155],
        [0.974, 0.178],
        [0.963, 0.192],
        [0.9, 0.182],
        [0.788, 0.139],
        [0.56, 0.087],
        [0.38, 0.087],
        [0, 0.087],
      ]),
      (r, y) => (y <= 0.087 ? 0.08 + 0.21 * r : y < 0.183 ? 0.35 + 0.45 * r : 0.9),
    ),
    cup,
    0,
  );
  add(gold, ring(0.962, 0.014), cup, 0.187);
  add(green, ring(0.84, 0.018), cup, 0.157);
  add(shadow, cylinder(0.396, 0.017), cup, 0.096);
  add(gold, cylinder(0.37, 0.04), cup, 0.119);
  add(
    porcelain,
    glaze(
      lathe([
        [0, 0.134],
        [0.35, 0.134],
        [0.35, 0.193],
        [0.395, 0.236],
        [0.51, 0.313],
        [0.583, 0.433],
        [0.646, 0.618],
        [0.672, 0.836],
        [0.679, 0.993],
        [0.675, 1.028],
        [0.65, 1.042],
        [0.62, 1.024],
        [0.588, 0.619],
        [0.47, 0.374],
        [0, 0.287],
      ]),
      (_, y) => 0.16 + 0.75 * T.MathUtils.smoothstep(y, 0.1, 0.64),
    ),
    cup,
    0,
  );
  add(
    green,
    lathe([
      [0.661, 0.692],
      [0.675, 0.838],
      [0.679, 0.914],
    ]),
    cup,
    0,
  );
  add(gold, ring(0.678, 0.012), cup, 0.919);
  add(gold, ring(0.661, 0.012), cup, 0.689);
  add(gold, ring(0.655, 0.019), cup, 1.032);
  const inlay = mat(0xe4b165, 0.49, 0.33);
  for (let i = 0; i < 20; i++) {
    const a = (i * tau) / 20;
    const inset = new T.OctahedronGeometry(0.058).scale(0.7, 1, 0.28).rotateY(a);
    add(inlay, inset, cup + 0.674 * Math.sin(a), 0.8, 0.674 * Math.cos(a));
  }
  const handle = new T.CatmullRomCurve3([
    new T.Vector3(0.61, 0.852, 0),
    new T.Vector3(0.895, 0.853, 0),
    new T.Vector3(1, 0.714, 0),
    new T.Vector3(0.88, 0.504, 0),
    new T.Vector3(0.55, 0.404, 0),
  ]);
  add(ivory, new T.TubeGeometry(handle, 36, 0.069, 14), cup, 0);
  for (const t of [0.131, 0.176, 0.864, 0.912]) {
    const v = handle.getPointAt(t),
      tangent = handle.getTangentAt(t);
    const loop = ring(0.066, 0.008).rotateZ(Math.atan2(-tangent.x, tangent.y));
    add(gold, loop, cup + v.x, v.y);
  }
  add(chocolate, cylinder(0.626, 0.04), cup, 0.91);
  add(
    new T.MeshStandardMaterial({ map: drink, roughness: 0.27 }),
    new T.CircleGeometry(0.626, 72).rotateX(-tau / 4),
    cup,
    0.931,
  );
  add(mat(0xb6753d), ring(0.611, 0.009), cup, 0.93);

  // Reverse of the tin. The concentric barrel, iris and red tally make a
  // second observer legible even when the object is thumbnail-sized.
  const h = 1.28;
  function barrel(m: T.Material, r: number, depth: number, z: number) {
    add(m, cylinder(r, depth).rotateX(-tau / 4), tin, h, -z);
  }
  barrel(iron, 0.598, 0.272, 0.814);
  barrel(copper, 0.566, 0.044, 0.943);
  barrel(gold, 0.553, 0.027, 0.964);
  barrel(iron, 0.529, 0.125, 1.026);
  barrel(steel, 0.501, 0.017, 1.092);
  barrel(iron, 0.485, 0.08, 1.133);
  for (const [r, z] of [
    [0.476, 1.176],
    [0.417, 1.176],
    [0.379, 1.176],
  ]) {
    add(gold, new T.TorusGeometry(r, 0.008, 6, 80), tin, h, -z);
  }
  for (let i = 0; i < 56; i++) {
    const a = (i * tau) / 56;
    add(
      i % 7 ? steel : gold,
      new T.BoxGeometry(0.012, i % 7 ? 0.029 : 0.045, 0.006).rotateZ(-a),
      tin + 0.449 * Math.sin(a),
      h + 0.449 * Math.cos(a),
      -1.176,
    );
  }
  const coated = new T.MeshBasicMaterial({ map: reflection, toneMapped: false });
  add(coated, new T.CircleGeometry(0.366, 84).rotateY(Math.PI), tin, h, -1.18);
  const dome = new T.MeshStandardMaterial({
    color: 0x336baf,
    metalness: 0.53,
    roughness: 0.08,
    transparent: true,
    opacity: 0.135,
  });
  add(dome, new T.SphereGeometry(0.366, 56, 16).scale(1, 1, 0.34), tin, h, -1.17);
  add(iron, cylinder(0.084, 0.06).rotateX(-tau / 4), tin, h + 0.811, -0.91);
  add(gold, new T.TorusGeometry(0.077, 0.01, 8, 24), tin, h + 0.811, -0.943);
  add(
    new T.MeshBasicMaterial({ color: 0xff2412, toneMapped: false }),
    new T.SphereGeometry(0.062, 22, 12),
    tin,
    h + 0.811,
    -0.949,
  );

  add(
    new T.MeshBasicMaterial({ color: 0xffd5a5, toneMapped: false }),
    new T.SphereGeometry(0.014, 10, 6),
    tin + 0.022,
    h + 0.836,
    -1.003,
  );
  for (const [material, parts] of batches) {
    const geometry = mergeGeometries(parts);
    for (const part of parts) part.dispose();
    model.add(new T.Mesh(geometry, material));
  }
  batches.clear();

  // Frame the visible silhouette rather than a bounding box. The tray and
  // handle have very different projected widths during the half turn.
  const contour: T.Vector3[] = [];
  function rim(cx: number, y: number, rx: number, rz = rx) {
    for (let i = 0; i < 32; i++) {
      const a = (i * tau) / 32;
      contour.push(new T.Vector3(cx + rx * Math.sin(a), y, rz * Math.cos(a)));
    }
  }
  rim(0, -0.16, 2.2, 1.26);
  rim(0, 0.1, 2.26, 1.3);
  rim(cup, 1.06, 0.7);
  rim(cup, 0.21, 0.98);
  rim(tin, 2.67, 0.94);
  rim(tin, 0.05, 0.93);
  const p = new T.Vector3();
  const poses = [
    { yaw: -0.388, pitch: 0.663, light: 0.14 },
    { yaw: 0, pitch: 0.115, light: 1.62 },
    { yaw: -Math.PI - 0.13, pitch: 0.155, light: 0.05 },
  ];
  let { yaw, pitch, light: power } = poses[0];
  let active = 0,
    frame = 0,
    alive = true;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  function render() {
    if (!alive || document.hidden) return;
    model.rotation.set(pitch, yaw, 0, "XYZ");
    fill.intensity = power;
    let left = Infinity,
      top = -Infinity,
      right = -Infinity,
      bottom = Infinity;
    for (const v of contour) {
      p.copy(v).applyQuaternion(model.quaternion);
      const z = camera.position.z - p.z,
        x = p.x / z,
        y = p.y / z;
      left = Math.min(left, x);
      right = Math.max(right, x);
      bottom = Math.min(bottom, y);
      top = Math.max(top, y);
    }
    const width = Math.max(right - left, (top - bottom) * camera.aspect) / 0.92;
    const height = width / camera.aspect;
    const cx = (right + left) / 2,
      cy = (top + bottom) / 2;
    camera.projectionMatrix.makePerspective(
      (cx - width / 2) * camera.near,
      (cx + width / 2) * camera.near,
      (cy + height / 2) * camera.near,
      (cy - height / 2) * camera.near,
      camera.near,
      camera.far,
    );
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    renderer.render(scene, camera);
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!alive || !w || !h) return;
    camera.aspect = w / h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7, 1280 / Math.max(w, h)));
    renderer.setSize(w, h, false);
    render();
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }
  function turn(degrees: number, immediate: boolean) {
    if (!alive || !Number.isFinite(degrees)) return;
    stop();
    const target = poses[active];
    const start = performance.now(),
      from = yaw % tau,
      tilt = pitch,
      brightness = power;
    const angle = target.yaw + T.MathUtils.degToRad(degrees) - from;
    const delta = Math.atan2(Math.sin(angle), Math.cos(angle));
    const duration = immediate || reduce.matches || document.hidden ? 0 : 510 + 155 * Math.abs(delta);
    function tick(now: number) {
      if (!alive) return;
      const t = duration ? T.MathUtils.smootherstep(now - start, 0, duration) : 1;
      yaw = from + delta * t;
      pitch = T.MathUtils.lerp(tilt, target.pitch, t);
      power = T.MathUtils.lerp(brightness, target.light, t);
      render();
      frame = t < 1 ? requestAnimationFrame(tick) : 0;
    }
    if (!duration) tick(start);
    else if (Math.abs(delta) > 0.0001 || pitch !== target.pitch || power !== target.light)
      frame = requestAnimationFrame(tick);
  }
  function focus(index: number, immediate = false) {
    if (!Number.isInteger(index) || !poses[index]) return;
    active = index;
    turn(0, immediate);
  }
  function settle() {
    turn(0, true);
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
    model.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    artwork.dispose();
    reflection.dispose();
    occlusion.dispose();
    drink.dispose();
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
  return { focus, turn, dispose };
}
