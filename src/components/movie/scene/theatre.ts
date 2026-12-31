import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// A mechanical paper theatre. The foreground sea is cut from separate sheets,
// the sky runs on two rollers and the viewer can turn the case over.
const TAU = Math.PI * 2;
function paintings() {
  let seed = 1793;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function paint(w: number, h: number, fill: (c: CanvasRenderingContext2D) => void) {
    const sheet = document.createElement("canvas");
    sheet.width = w;
    sheet.height = h;
    const c = sheet.getContext("2d");
    if (!c) throw Error("Cannot prepare the scenery");
    fill(c);
    const texture = new T.CanvasTexture(sheet);
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }
  const wood = paint(512, 256, (c) => {
    const pixels = c.createImageData(512, 256);
    const strands = Array.from({ length: 300 }, () => random() * 32);
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 512; x++) {
        const n = (512 * y + x) * 4;
        const bend = y + 5 * Math.sin(x * 0.021 + y * 0.09) + 2 * Math.cos(x * 0.038 - y * 0.027);
        const depth = strands[12 + Math.floor(bend)] + 10 * Math.sin(bend * 0.7) + random() * 8;
        pixels.data.set([66 + depth, 22 + 0.56 * depth, 12 + 0.4 * depth, 255], n);
      }
    c.putImageData(pixels, 0, 0);
  });
  const dawn = paint(1024, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512);
    for (const [p, col] of [
      [0, "#041e3d"],
      [0.28, "#09669b"],
      [0.54, "#6db9c9"],
      [0.66, "#fddc96"],
      [0.73, "#ce6545"],
      [1, "#122e4b"],
    ] as const)
      g.addColorStop(p, col);
    c.fillStyle = g;
    c.fillRect(0, 0, 1024, 512);
    const haze = c.createRadialGradient(510, 310, 11, 510, 310, 300);
    haze.addColorStop(0, "#fff9b4");
    haze.addColorStop(0.24, "#ffb553cd");
    haze.addColorStop(1, "#ffb55d00");
    c.fillStyle = haze;
    c.fillRect(0, 0, 1024, 512);
    c.save();
    c.translate(510, 310);
    c.fillStyle = "#ffe5a545";
    for (let i = 0; i < 36; i++) {
      c.rotate(TAU / 36);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(-8, 280);
      c.lineTo(15, 295);
      c.fill();
    }
    c.strokeStyle = "#fff6adbf";
    c.lineWidth = 2;
    for (const r of [112, 106, 82]) {
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.stroke();
    }
    c.fillStyle = "#ffffdf";
    c.shadowColor = "#fffa8c";
    c.shadowBlur = 44;
    c.beginPath();
    c.arc(0, 0, 62, 0, TAU);
    c.fill();
    c.restore();
    for (let i = 0; i < 210; i++) {
      c.fillStyle = "#ffedb9";
      c.globalAlpha = 0.4 + random() * 0.55;
      c.beginPath();
      c.arc(random() * 1024, random() * 200, random() * 2, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
    // Horizon and the highlights on the painted sea.
    c.fillStyle = "#15688d";
    c.fillRect(0, 344, 1024, 168);
    for (let i = 0; i < 1200; i++) {
      const x = random() * 1024,
        y = 344 + random() * 168;
      c.fillStyle = Math.abs(x - 500) < random() * 175 ? "#ffcd6cbe" : "#9ddefb57";
      c.fillRect(x, y, random() * 75 + 1, 1 + random() * 3);
    }
    const shade = c.createRadialGradient(508, 275, 210, 508, 275, 545);
    shade.addColorStop(0, "#00000000");
    shade.addColorStop(1, "#040e32cd");
    c.fillStyle = shade;
    c.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 5500; i++) {
      c.fillStyle = i % 2 ? "#ffd49d11" : "#34231313";
      c.fillRect(random() * 1024, random() * 512, random() * 42 + 3, random() * 3);
    }
  });
  const light = paint(384, 384, (c) => {
    const g = c.createRadialGradient(192, 190, 20, 192, 190, 198);
    g.addColorStop(0, "#fffef7");
    g.addColorStop(0.36, "#fff597");
    g.addColorStop(0.72, "#eb8642");
    g.addColorStop(1, "#6f3416");
    c.fillStyle = g;
    c.fillRect(0, 0, 384, 384);
    c.translate(192, 190);
    c.fillStyle = "#fff7c144";
    for (let i = 0; i < 24; i++) {
      c.rotate(TAU / 24);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(-16, 270);
      c.lineTo(18, 270);
      c.fill();
    }
  });
  const haze = paint(192, 192, (c) => {
    const g = c.createRadialGradient(96, 96, 0, 96, 96, 96);
    g.addColorStop(0, "#fffeec");
    g.addColorStop(0.24, "#ffdf8a7a");
    g.addColorStop(1, "#e6702400");
    c.fillStyle = g;
    c.fillRect(0, 0, 192, 192);
  });
  const shadow = paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 43, 64, 64, 64);
    g.addColorStop(0, "#000d");
    g.addColorStop(1, "#0000");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  return { wood, dawn, light, haze, shadow };
}
export function mountTheatre(canvas: HTMLCanvasElement, onLost: () => void) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.88;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(23, 1, 0.1, 40);
  camera.position.z = 13;
  const studio = new T.PMREMGenerator(renderer),
    room = new RoomEnvironment();
  const env = studio.fromScene(room, 0.05, 0.1, 100, { size: 64 });
  room.dispose();
  studio.dispose();
  scene.environment = env.texture;
  scene.environmentIntensity = 0.46;
  const model = new T.Group();
  model.position.y = 0.187;
  scene.add(model);
  const lamp = (color: number, intensity: number, x: number, y: number, z: number) => {
    const l = new T.DirectionalLight(color, intensity);
    l.position.set(x, y, z);
    scene.add(l);
  };
  lamp(0xffde9d, 2.4, -5, 7, 4);
  lamp(0xffb762, 3.6, 4, 3, -4);
  lamp(0x9edbff, 0.57, 5, 4, 3);
  const backlight = new T.PointLight(0xffba57, 0, 4.7, 1.5);
  backlight.position.set(0, 0.15, 1.35);
  model.add(backlight);
  const maps = paintings();
  const finish = (color: number, metalness = 0.6, roughness = 0.3) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const glow = new T.MeshBasicMaterial({
    map: maps.haze,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
  });
  const shadow = new T.MeshBasicMaterial({ map: maps.shadow, transparent: true, depthWrite: false });
  const halo = new T.Mesh(
    new T.PlaneGeometry(4.5, 3.8),
    new T.MeshBasicMaterial({
      map: maps.haze,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    }),
  );
  halo.position.set(0, 0.12, 1.19);
  model.add(halo);
  const walnut = new T.MeshStandardMaterial({ map: maps.wood, metalness: 0.1, roughness: 0.4 });
  const gold = finish(0xe29b36, 0.89, 0.26),
    goldLeaf = finish(0xffde9d, 0.69, 0.27);
  const bronze = finish(0x955327, 0.75, 0.35),
    ebony = finish(0x180f11, 0.29, 0.45);
  const enamel = finish(0x134247, 0.39, 0.42),
    ink = finish(0x072831, 0.49, 0.35);
  const canvasPaint = new T.MeshBasicMaterial({ map: maps.dawn, toneMapped: false });
  const sunrise = new T.MeshBasicMaterial({ map: maps.light, toneMapped: false });
  const lampGlass = new T.MeshBasicMaterial({ color: 0xffe497, toneMapped: false });
  type Batch = Map<T.Material, T.BufferGeometry[]>;
  const frame: Batch = new Map();
  function add(m: T.Material, g: T.BufferGeometry, b: Batch = frame) {
    const batch = b.get(m) ?? [];
    batch.push(g);
    b.set(m, batch);
    return g;
  }
  function bake(batch: Batch, parent: T.Group) {
    for (const [mat, parts] of batch) {
      const combined = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
      if (!combined) throw Error("Invalid theatre geometry");
      for (const g of parts) g.dispose();
      parent.add(new T.Mesh(combined, mat));
    }
    batch.clear();
  }
  function bar(
    m: T.Material,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    r = 0,
    b: Batch = frame,
  ) {
    return add(
      m,
      (r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d)).translate(x, y, z),
      b,
    );
  }
  function disc(m: T.Material, r: number, h: number, x: number, y: number, z: number, b: Batch = frame) {
    return add(m, new T.CylinderGeometry(r, r, h, 32).rotateX(Math.PI / 2).translate(x, y, z), b);
  }
  function rim(m: T.Material, r: number, t: number, x: number, y: number, z: number, b: Batch = frame) {
    return add(m, new T.TorusGeometry(r, t, 6, 40).translate(x, y, z), b);
  }
  function cut(
    m: T.Material,
    shape: T.Shape,
    x: number,
    y: number,
    z: number,
    d: number,
    bevel = 0.007,
    b: Batch = frame,
  ) {
    return add(
      m,
      new T.ExtrudeGeometry(shape, {
        depth: d,
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 1,
        curveSegments: 8,
      }).translate(x, y, z),
      b,
    );
  }
  function sparkle(x: number, y: number, z: number, r: number, m: T.Material = goldLeaf, n = 4) {
    const s = new T.Shape();
    for (let i = 0; i < n * 2; i++) {
      const angle = (Math.PI * i) / n,
        rad = i % 2 ? 0.34 * r : r;
      const px = rad * Math.sin(angle),
        py = rad * Math.cos(angle);
      if (!i) s.moveTo(px, py);
      else s.lineTo(px, py);
    }
    s.closePath();
    cut(m, s, x, y, z, 0.025, 0.004);
  }

  // Mahogany plinth, turned brass feet and gilt mouldings.
  for (const s of [-1, 1])
    for (const z of [-0.57, 0.57]) {
      add(bronze, new T.SphereGeometry(0.166, 16, 12).scale(1, 0.8, 1).translate(s * 2.85, -2, z));
      add(gold, new T.CylinderGeometry(0.13, 0.16, 0.054, 24).translate(s * 2.85, -2.116, z));
    }
  for (const [material, w, h, d, y] of [
    [ebony, 6.83, 0.12, 1.9, -1.919],
    [gold, 6.82, 0.036, 1.9, -1.857],
    [walnut, 6.68, 0.37, 1.78, -1.676],
    [bronze, 6.77, 0.062, 1.88, -1.493],
    [gold, 6.91, 0.039, 1.94, -1.444],
    [walnut, 6.95, 0.104, 1.97, -1.389],
    [walnut, 6.66, 0.25, 1.65, 1.45],
    [gold, 6.79, 0.075, 1.78, 1.565],
    [ebony, 6.91, 0.12, 1.86, 1.66],
    [gold, 6.93, 0.038, 1.88, 1.724],
  ] as const)
    bar(material, w, h, d, 0, y, 0, 0.019);
  bar(ink, 6.24, 0.22, 0.047, 0, -1.683, 0.893);
  for (const y of [-1.798, -1.566]) bar(gold, 6.27, 0.017, 0.025, 0, y, 0.927);
  for (let i = -13; i < 14; i++) sparkle(i * 0.223, -1.678, 0.92, i % 2 ? 0.043 : 0.079, gold);
  for (const s of [-1, 1]) {
    bar(walnut, 0.47, 2.77, 1.5, 3.01 * s, 0, 0, 0.062);
    bar(ebony, 0.592, 2.78, 0.174, 3 * s, 0, 0.787, 0.056);
    bar(ink, 0.52, 2.61, 0.156, 3 * s, 0, 0.826, 0.045);
    for (const y of [-1.17, 1.155]) {
      bar(bronze, 0.653, 0.23, 0.391, 3.002 * s, y, 0.792, 0.04);
      for (const offset of [-0.107, 0.11])
        bar(gold, 0.677, 0.044, 0.4, 3.002 * s, y + offset, 0.812, 0.012);
      disc(gold, 0.097, 0.022, 3.002 * s, y, 0.995);
      disc(ink, 0.059, 0.022, 3.002 * s, y, 1.012);
    }
    for (const x of [-0.2, 0.2]) bar(gold, 0.038, 2.105, 0.036, 3 * s + x, 0, 0.923, 0.015);
    for (let k = -3; k <= 3; k++) sparkle(3 * s, k * 0.302, 0.926, k === 0 ? 0.146 : 0.076, goldLeaf);
    for (const y of [-1.18, 1.18]) {
      bar(bronze, 0.051, 0.19, 1.5, 3.256 * s, y, 0, 0.02);
      for (const z of [-0.59, 0, 0.59])
        add(gold, new T.SphereGeometry(0.048, 10, 7).translate(3.28 * s, y, z));
    }
    add(bronze, new T.CylinderGeometry(0.103, 0.14, 0.12, 20).translate(3 * s, 1.791, 0));
    add(gold, new T.SphereGeometry(0.124, 16, 10).translate(3 * s, 1.92, 0));
  }
  // Bent pediment and a compass rose.
  for (const [h, m] of [
    [0, gold],
    [0.051, walnut],
    [0.146, gold],
  ] as const) {
    const path = new T.Shape();
    path.moveTo(-2.87, 1.292 + h);
    path.bezierCurveTo(-1.32, 1.292 + h, -1.01, 1.957 + h, 0, 1.957 + h);
    path.bezierCurveTo(1.01, 1.957 + h, 1.32, 1.292 + h, 2.87, 1.292 + h);
    path.lineTo(2.87, 1.277);
    path.lineTo(-2.87, 1.277);
    cut(m, path, 0, 0, 0.75 - h, 0.175, 0.009);
  }
  for (const [m, r, z] of [
    [bronze, 0.461, 0.9],
    [gold, 0.426, 0.95],
    [ink, 0.39, 1],
  ] as const)
    disc(m, r, 0.08, 0, 1.699, z);
  rim(goldLeaf, 0.346, 0.012, 0, 1.699, 1.049);
  sparkle(0, 1.699, 1.05, 0.32, goldLeaf, 8);
  disc(bronze, 0.1, 0.041, 0, 1.699, 1.097);
  disc(gold, 0.064, 0.05, 0, 1.699, 1.12);
  for (let i = -10; i < 11; i++)
    if (Math.abs(i) > 1) {
      disc(bronze, 0.066, 0.021, i * 0.273, 1.45, 0.94);
      disc(lampGlass, 0.04, 0.021, i * 0.273, 1.45, 0.956);
      add(glow, new T.PlaneGeometry(0.31, 0.31).translate(i * 0.273, 1.45, 0.974));
    }

  // The left and right sheets are wound up on rollers out of sight. Simulate
  // the exposed portion with a moving inner edge and an equal UV displacement.
  bar(ink, 5.75, 2.96, 0.14, 0, 0, -0.58);
  add(sunrise, new T.PlaneGeometry(5.6, 2.8).translate(0, 0, -0.49));
  const drops = [-1, 1].map((side) => {
    const geo = new T.PlaneGeometry(2.8, 2.8);
    const panel = new T.Mesh(geo, canvasPaint);
    panel.position.z = -0.42;
    model.add(panel);
    return { side, geo };
  });
  for (const sign of [-1, 1]) {
    // Punched paper clouds, suspended on hairline brass threads.
    for (const [cx, cy, w, z] of [
      [1.94, 0.37, 0.59, 0.22],
      [1.24, 0.857, 0.373, 0.07],
      [0.656, 0.608, 0.237, -0.19],
    ]) {
      const x = sign * cx,
        y = cy + (sign === 1 ? 0.19 : 0);
      bar(gold, 0.008, 1.37 - y, 0.01, x, (1.37 + y) / 2, z);
      const shape = new T.Shape();
      shape.moveTo(-w, 0);
      shape.bezierCurveTo(-w, 0.18 * w, -w * 0.82, 0.24 * w, -w * 0.66, 0.23 * w);
      shape.bezierCurveTo(-w * 0.54, 0.64 * w, -0.19 * w, 0.45 * w, -0.19 * w, 0.45 * w);
      shape.bezierCurveTo(0.12 * w, 0.93 * w, 0.49 * w, 0.57 * w, 0.5 * w, 0.33 * w);
      shape.bezierCurveTo(0.97 * w, 0.41 * w, w, 0.17 * w, w, 0);
      shape.closePath();
      cut(gold, shape, x, y, z, 0.043, 0.013);
      cut(goldLeaf, shape, x, y + 0.015, z + 0.066, 0.014, 0.002);
    }
    for (const [x, y, h] of [
      [2.34, 0.93, 0.12],
      [1.163, 0.42, 0.09],
      [0.39, 1.06, 0.08],
    ]) {
      bar(gold, 0.008, 1.4 - y, 0.009, sign * x, (y + 1.4) / 2, 0.32);
      sparkle(sign * x, y, 0.33, h);
    }
  }

  // Cutout waves with a separate gilded lip. Perspective separates the planes.
  for (const [i, color] of [0x096892, 0x00576b, 0x043753, 0x012538].entries()) {
    const s = new T.Shape(),
      y = -0.592 - i * 0.179,
      z = -0.33 + i * 0.32;
    const l: T.Vector3[] = [];
    for (let j = 0; j <= 138; j++) {
      const x = (j * 5.61) / 138 - 2.805;
      const p = 7 * x + 0.95 * i;
      const h =
        y + (0.061 + 0.013 * i) * Math.sin(p) + 0.025 * Math.cos(2 * p + 1.04) + 0.025 * Math.sin(p * 0.37);
      if (j === 0) s.moveTo(x, h);
      else s.lineTo(x, h);
      l.push(new T.Vector3(x, h, z + 0.078));
    }
    s.lineTo(2.805, -1.48);
    s.lineTo(-2.805, -1.48);
    s.closePath();
    cut(finish(color, 0.21, 0.53), s, 0, 0, z, 0.06, 0.008);
    add(i % 2 ? gold : goldLeaf, new T.TubeGeometry(new T.CatmullRomCurve3(l), 116, 0.016, 5, false));
  }
  // Drive train on the reverse. All pinions have the same tooth pitch.
  bar(walnut, 6.195, 2.77, 0.16, 0, 0, -0.741, 0.057);
  bar(enamel, 5.752, 2.53, 0.036, 0, 0, -0.838, 0.02);
  for (const s of [-1, 1]) {
    bar(gold, 5.74, 0.022, 0.021, 0, s * 1.231, -0.863);
    bar(gold, 0.022, 2.48, 0.021, s * 2.841, 0, -0.863);
    for (const y of [-1.242, 0, 1.242]) {
      disc(bronze, 0.086, 0.055, 2.984 * s, y, -0.856);
      disc(gold, 0.05, 0.077, 2.984 * s, y, -0.898);
    }
    for (const x of [1.046, 2.19]) {
      bar(bronze, 0.047, 2.454, 0.041, x * s, 0, -0.9);
      bar(gold, 0.017, 2.454, 0.049, x * s, 0, -0.9);
    }
  }
  const wheels: { g: T.Group; velocity: number; phase: number }[] = [];
  function wheel(x: number, y: number, n: number, sense: number, m: T.Material, phase = 0) {
    const r = n * 0.031;
    add(
      shadow,
      new T.PlaneGeometry(r * 2.35, r * 2.35).rotateY(Math.PI).translate(x - 0.04, y - 0.055, -0.936),
    );
    const g = new T.Group();
    g.position.set(x, y, -1.05);
    model.add(g);
    const parts: Batch = new Map();
    const shape = new T.Shape();
    for (let i = 0; i < n; i++)
      for (const [a, dr] of [
        [-0.5, -0.042],
        [-0.29, -0.042],
        [-0.16, 0.037],
        [0.16, 0.037],
        [0.29, -0.042],
      ]) {
        const theta = ((i + a) * TAU) / n;
        const X = Math.cos(theta) * (r + dr),
          Y = Math.sin(theta) * (r + dr);
        if (i === 0 && a === -0.5) shape.moveTo(X, Y);
        else shape.lineTo(X, Y);
      }
    shape.closePath();
    const hole = new T.Path();
    hole.absarc(0, 0, r * 0.745, 0, TAU, true);
    shape.holes.push(hole);
    cut(m, shape, 0, 0, -0.04, 0.086, 0.006, parts);
    rim(goldLeaf, r * 0.796, 0.012, 0, 0, -0.051, parts);
    for (let i = 0; i < 8; i++) {
      bar(m, 0.065, r * 0.83, 0.067, 0, 0, 0, 0.013, parts)
        .translate(0, r * 0.39, 0)
        .rotateZ((i * TAU) / 8);
    }
    disc(bronze, r * 0.31, 0.148, 0, 0, 0, parts);
    disc(goldLeaf, r * 0.243, 0.072, 0, 0, -0.09, parts);
    disc(ebony, r * 0.184, 0.041, 0, 0, -0.113, parts);
    disc(gold, 0.056, 0.053, 0, 0, -0.139, parts);
    bar(ebony, 0.069, 0.013, 0.012, 0, 0, -0.164, 0, parts);
    bake(parts, g);
    wheels.push({ g, velocity: (sense * 31) / n, phase });
  }
  wheel(0, 0.026, 31, 1, gold);
  for (const s of [-1, 1]) {
    const angle = Math.atan2(0.447, s * 1.484);
    const phase = (angle * 50 + 18 * Math.PI) / 19;
    wheel(s * 1.484, 0.473, 19, -1, bronze, phase);
    wheel(
      s * 2.266,
      -0.366,
      18,
      1,
      gold,
      (Math.atan2(-0.839, s * 0.782) * 37 + 17 * Math.PI - 19 * phase) / 18,
    );
    wheel(s * 1.241, -0.693, 15, -1, goldLeaf, (Math.atan2(-0.719, s * 1.241) * 46 + 14 * Math.PI) / 15);
  }
  bake(frame, model);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const angles = [-0.373, Math.PI - 0.444, 0.214];
  let yaw = angles[0],
    opening = 0,
    fromAngle = yaw,
    toAngle = yaw,
    fromGap = 0,
    toGap = 0;
  let alive = true,
    raf = 0,
    start = 0;
  function draw() {
    if (!alive) return;
    const gap = opening * 0.729;
    for (const { side, geo } of drops) {
      const p = geo.getAttribute("position"),
        uv = geo.getAttribute("uv");
      for (let i = 0; i < 4; i++) {
        const inner = side === 1 ? !(i % 2) : !!(i % 2);
        p.setX(i, side * (inner ? gap : 2.8));
        uv.setX(i, inner ? 0.5 : (side === 1 ? 1 : 0) - (side * gap) / 5.6);
      }
      p.needsUpdate = uv.needsUpdate = true;
    }
    for (const w of wheels) w.g.rotation.z = w.phase + w.velocity * (yaw * 0.475 + opening * 1.71);
    halo.material.opacity = opening * 0.52;
    backlight.intensity = 0.9 + opening * 4.6;
    // The nearest foot sweeps towards the lens in profile. Ease out to keep it framed.
    camera.zoom = Math.min(0.989, camera.aspect / 1.535) * (1 - 0.14 * Math.sin(yaw) ** 4);
    camera.updateProjectionMatrix();
    model.rotation.set(0.117, yaw, 0, "XYZ");
    renderer.render(scene, camera);
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!alive || !w || !h) return;
    camera.aspect = w / h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6, 1260 / Math.max(w, h)));
    renderer.setSize(w, h, false);
    draw();
  }
  function turn(now: number) {
    const t = reduced.matches ? 1 : Math.min(1, (now - start) / 1050);
    const ease = 0.5 - Math.cos(Math.PI * t) * 0.5;
    yaw = fromAngle + (toAngle - fromAngle) * ease;
    opening = fromGap + (toGap - fromGap) * ease;
    raf = t >= 1 ? 0 : requestAnimationFrame(turn);
    draw();
  }
  let drag: { id: number; x: number; yaw: number } | null = null;
  function focus(index: number, immediate = false) {
    if (!alive || !Number.isInteger(index) || index < 0 || index >= angles.length) return;
    drag = null;
    cancelAnimationFrame(raf);
    fromAngle = yaw;
    fromGap = opening;
    toAngle = angles[index] + TAU * Math.round((yaw - angles[index]) / TAU);
    toGap = index === 2 ? 1 : 0;
    start = performance.now();
    if (fromAngle === toAngle && fromGap === toGap) {
      draw();
      return;
    }
    turn(immediate ? start + 1050 : start);
  }
  function down(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return;
    drag = { id: e.pointerId, x: e.clientX, yaw };
    canvas.setPointerCapture(e.pointerId);
    cancelAnimationFrame(raf);
  }
  function move(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return;
    yaw = drag.yaw + ((e.clientX - drag.x) * 4.5) / canvas.clientWidth;
    draw();
  }
  function up() {
    if (drag && opening !== toGap) {
      fromAngle = toAngle = yaw;
      fromGap = opening;
      start = performance.now();
      turn(start);
    }
    drag = null;
  }
  const observer = new ResizeObserver(resize);
  const touch = canvas.style.touchAction;
  canvas.style.touchAction = "pan-y pinch-zoom";
  function dispose() {
    if (!alive) return;
    alive = false;
    observer.disconnect();
    cancelAnimationFrame(raf);
    canvas.removeEventListener("webglcontextlost", lost);
    canvas.removeEventListener("pointerdown", down);
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("lostpointercapture", up);
    canvas.style.touchAction = touch;
    const materials = new Set<T.Material>();
    model.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        materials.add(o.material);
      }
    });
    materials.forEach((m) => m.dispose());
    Object.values(maps).forEach((map) => map.dispose());
    env.dispose();
    renderer.dispose();
  }
  function lost() {
    dispose();
    onLost();
  }
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("lostpointercapture", up);
  observer.observe(canvas);
  resize();
  return { focus, dispose };
}
