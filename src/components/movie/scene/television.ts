import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// A fictional domestic set. All surfaces and the test signal are drawn here.
export function mountTelevision(
  canvas: HTMLCanvasElement,
  onLost: () => void,
): {
  focus: (index: number) => void;
  dispose: () => void;
} {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(29, 1, 0.1, 40);
  camera.position.z = 10.4;
  const studio = new T.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const reflections = studio.fromScene(room, 0.05, 0.1, 100, { size: 64 });
  room.dispose();
  studio.dispose();
  scene.environment = reflections.texture;
  scene.environmentIntensity = 0.75;
  const model = new T.Group();
  scene.add(model);
  const light = (color: number, intensity: number, x: number, y: number, z: number) => {
    const l = new T.DirectionalLight(color, intensity);
    l.position.set(x, y, z);
    scene.add(l);
  };
  light(0xffe6c6, 3, -4, 6, 4);
  light(0xffba5a, 3.8, 2, 4, -3);
  light(0x9abff4, 1.65, 4, 3, 2);

  let seed = 10909;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function paint(w: number, h: number) {
    const sheet = document.createElement("canvas");
    sheet.width = w;
    sheet.height = h;
    const c = sheet.getContext("2d");
    if (!c) throw new Error("Cannot prepare the television surface");
    const texture = new T.CanvasTexture(sheet);
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = 4;
    return { c, texture };
  }
  const veneer = paint(768, 512);
  const wood = veneer.c;
  // One CPU-side texture upload. Long antialiased paths for every strand
  // are expensive in software WebGL and on small mobile GPUs.
  const grain = wood.createImageData(768, 512);
  const veins = Array.from({ length: 576 }, () => random() * 32);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 768; x++) {
      const i = (y * 768 + x) * 4;
      const warp = y + Math.cos(x * 0.009 + y * 0.028) * 4 + Math.sin(x * 0.021 - y * 0.008) * 2;
      const v = veins[Math.floor(warp) + 32] + Math.sin(0.57 * warp) * 7 + random() * 11;
      grain.data[i] = 107 + v;
      grain.data[i + 1] = 51 + 0.84 * v;
      grain.data[i + 2] = 21 + 0.69 * v;
      grain.data[i + 3] = 255;
    }
  }
  wood.putImageData(grain, 0, 0);
  const signal = paint(768, 576);
  const c = signal.c;
  function show(index: number) {
    c.fillStyle = "#0d1317";
    c.fillRect(0, 0, 768, 576);
    if (index === 0) {
      const bars = ["#d9ddcf", "#dfc239", "#21c9d2", "#46bf69", "#ca54b0", "#d43430", "#395dc0"];
      bars.forEach((v, i) => {
        c.fillStyle = v;
        c.fillRect(i * 110, 0, 110, 412);
        c.fillStyle = i % 2 ? "#151824" : bars[6 - i];
        c.fillRect(i * 110, 412, 110, 42);
      });
      for (let i = 0; i < 11; i++) {
        c.fillStyle = [
          "#0f233e",
          "#0f233e",
          "#f1eee1",
          "#f1eee1",
          "#2e2046",
          "#2e2046",
          "#0a1116",
          "#242329",
          "#111418",
          "#242329",
          "#111418",
        ][i];
        c.fillRect(i * 70, 454, 70, 122);
      }
      c.fillStyle = "#061011cd";
      c.fillRect(154, 190, 460, 160);
      // Seven-segment channel display, independent of system fonts.
      c.save();
      c.translate(175, 218);
      c.transform(1, 0, -0.055, 1, 0, 0);
      c.fillStyle = "#e1fff1";
      c.shadowColor = "#75ffba";
      c.shadowBlur = 14;
      const segments = [
        [5, 0, 42, 9],
        [45, 5, 9, 42],
        [45, 54, 9, 42],
        [5, 92, 42, 9],
        [0, 54, 9, 42],
        [0, 5, 9, 42],
        [5, 46, 42, 9],
      ];
      [6, 63, 111, 63, 111].forEach((mask, k) => {
        segments.forEach(([x, y, w, h], j) => {
          if (mask & (1 << j)) c.fillRect(x + k * 83, y, w, h);
        });
      });
      c.restore();
    } else if (index === 1) {
      const field = c.createImageData(768, 576);
      const pixels = field.data;
      for (let y = 0; y < 576; y++) {
        const gain = (0.6 + random() * 0.45) * (0.84 + 0.19 * Math.cos(y * 0.061));
        let v = 0;
        for (let x = 0; x < 768; x++) {
          if (x % 2 === 0 || random() > 0.56) v = Math.min(255, random() ** 1.5 * 315 * gain);
          const i = (y * 768 + x) * 4;
          pixels[i] = v * 0.88;
          pixels[i + 1] = v;
          pixels[i + 2] = v * 1.03;
          pixels[i + 3] = 255;
        }
      }
      c.putImageData(field, 0, 0);
    }
    if (index < 2) {
      c.fillStyle = "#03132055";
      for (let i = 0; i < 576; i += 3) c.fillRect(0, i, 768, 1);
    }
    const edge = c.createRadialGradient(368, 274, 124, 384, 294, 465);
    edge.addColorStop(0, "#00000000");
    edge.addColorStop(0.58, "#00121d19");
    edge.addColorStop(0.84, "#02101f55");
    edge.addColorStop(1, "#000408f0");
    c.fillStyle = edge;
    c.fillRect(0, 0, 768, 576);
    const glass = c.createRadialGradient(164, -20, 12, 164, -20, 406);
    glass.addColorStop(0, "#def3ff6e");
    glass.addColorStop(0.39, "#8cb0c834");
    glass.addColorStop(1, "#b2d8ec00");
    c.fillStyle = glass;
    c.fillRect(0, 0, 768, 576);
    c.fillStyle = "#e1f3ff18";
    c.beginPath();
    c.moveTo(40, 42);
    c.bezierCurveTo(102, 18, 344, 20, 598, 26);
    c.bezierCurveTo(391, 42, 196, 91, 36, 255);
    c.closePath();
    c.fill();
    c.fillStyle = "#f1c89112";
    c.beginPath();
    c.ellipse(664, 533, 110, 13, -0.19, 0, Math.PI * 2);
    c.fill();
    signal.texture.needsUpdate = true;
  }

  const material = (color: number, metalness: number, roughness: number) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const walnut = new T.MeshStandardMaterial({ map: veneer.texture, roughness: 0.36, metalness: 0.09 });
  const ebony = material(0x241e1a, 0.4, 0.45);
  const bakelite = material(0x101419, 0.15, 0.54);
  const brass = material(0xd0a76a, 0.87, 0.28);
  const bronze = material(0x84522a, 0.72, 0.36);
  const silver = material(0xd9cdb6, 0.91, 0.23);
  const dial = material(0x383531, 0.56, 0.27);
  const screen = new T.MeshBasicMaterial({ map: signal.texture, toneMapped: false });
  const indicator = new T.MeshBasicMaterial({ color: 0x9affbe, toneMapped: false });
  const pieces = new Map<T.Material, T.BufferGeometry[]>();
  function add(m: T.Material, g: T.BufferGeometry) {
    const batch = pieces.get(m) ?? [];
    batch.push(g);
    pieces.set(m, batch);
    return g;
  }
  function box(m: T.Material, w: number, h: number, d: number, x: number, y: number, z: number, r = 0) {
    const g = r > 0 ? new RoundedBoxGeometry(w, h, d, 3, r) : new T.BoxGeometry(w, h, d);
    return add(m, g.translate(x, y, z));
  }
  function disk(m: T.Material, r: number, d: number, x: number, y: number, z: number) {
    return add(m, new T.CylinderGeometry(r, r, d, 48).rotateX(Math.PI / 2).translate(x, y, z));
  }

  box(walnut, 4.92, 2.95, 2.06, 0, 0, 0, 0.16);
  box(ebony, 4.79, 2.82, 0.21, 0, 0, 0.997, 0.1);
  box(brass, 4.734, 2.766, 0.132, 0, 0, 1.074, 0.065);
  box(walnut, 4.685, 2.71, 0.14, 0, 0, 1.092, 0.07);
  box(ebony, 3.596, 2.53, 0.21, -0.477, 0, 1.119, 0.095);
  box(bronze, 3.52, 2.46, 0.21, -0.477, 0, 1.14, 0.102);
  box(bakelite, 3.474, 2.404, 0.354, -0.477, 0, 1.092, 0.17);

  // The face is a compound curve. Lens depth and bowed edges are geometry.
  const tube = new RoundedBoxGeometry(3.355, 2.295, 0.45, 9, 0.219);
  const pos = tube.getAttribute("position"),
    uv = tube.getAttribute("uv");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const u = x / 1.6775,
      v = y / 1.1475;
    const bulge = 0.17 * (1 - u * u * 0.69 - v * v * 0.58);
    pos.setXYZ(i, x * (1 - 0.032 * v * v), y * (1 - 0.052 * u * u), z + bulge);
    uv.setXY(i, 0.5 + 0.49 * u, 0.5 + 0.49 * v);
  }
  tube.computeVertexNormals();
  add(screen, tube.translate(-0.477, 0, 1.163));

  box(ebony, 0.916, 2.528, 0.12, 1.807, 0, 1.146, 0.053);
  box(bronze, 0.83, 2.423, 0.074, 1.807, 0, 1.186, 0.034);
  box(bakelite, 0.79, 2.383, 0.065, 1.807, 0, 1.208, 0.028);
  for (const [y, angle] of [
    [0.785, -0.64],
    [0.02, 0.92],
  ]) {
    const x = 1.807;
    disk(ebony, 0.356, 0.049, x, y, 1.248);
    disk(brass, 0.342, 0.052, x, y, 1.257);
    disk(bakelite, 0.323, 0.044, x, y, 1.274);
    for (let i = 0; i < 23; i++) {
      const a = (i / 22) * 4.74 - 2.37;
      box(i % 5 === 1 ? silver : brass, 0.012, i % 5 === 1 ? 0.06 : 0.036, 0.012, 0, 0, 0)
        .translate(0, 0.29, 0)
        .rotateZ(a)
        .translate(x, y, 1.297);
    }
    disk(bronze, 0.252, 0.089, x, y, 1.33);
    disk(silver, 0.236, 0.066, x, y, 1.386);
    disk(dial, 0.21, 0.057, x, y, 1.404);
    box(brass, 0.088, 0.39, 0.066, 0, 0, 0, 0.021).rotateZ(angle).translate(x, y, 1.437);
    box(ebony, 0.018, 0.112, 0.006, 0, 0, 0).translate(0, 0.12, 0).rotateZ(angle).translate(x, y, 1.472);
  }
  for (let i = 0; i < 9; i++) {
    box(dial, 0.664, 0.026, 0.044, 1.807, -0.403 - i * 0.059, 1.247, 0.01);
    box(bronze, 0.64, 0.006, 0.02, 1.807, -0.394 - i * 0.059, 1.264);
  }
  disk(ebony, 0.072, 0.062, 1.54, -1.061, 1.244);
  disk(indicator, 0.042, 0.024, 1.54, -1.061, 1.279);
  for (let i = 0; i < 3; i++)
    box(i === 2 ? brass : dial, 0.132, 0.122, 0.128, 1.725 + 0.158 * i, -1.061, 1.268, 0.021);

  for (const s of [-1, 1]) {
    for (const z of [-0.7, 0.74]) {
      box(ebony, 0.56, 0.205, 0.41, 1.808 * s, -1.535, z, 0.075);
      box(bronze, 0.545, 0.033, 0.388, 1.808 * s, -1.59, z, 0.015);
    }
    for (let i = 0; i < 9; i++) {
      box(ebony, 0.015, 1.64, 0.058, s * 2.46, 0.08, -0.728 + i * 0.078, 0.007);
    }
    // Sliding nickel aerials with ferrules and rounded tips.
    const start = new T.Vector3(s * 0.163, 1.559, -0.032);
    const end = new T.Vector3(s * 1.67, 2.586, -0.21);
    const delta = end.clone().sub(start);
    const length = delta.length();
    const rot = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), delta.clone().normalize());
    for (const [m, r, a, b] of [
      [silver, 0.029, 0, 0.56],
      [silver, 0.018, 0.56, 1],
      [brass, 0.038, 0.52, 0.57],
      [bronze, 0.047, 0, 0.14],
    ] as const) {
      const p = start.clone().lerp(end, (a + b) * 0.5);
      add(
        m,
        new T.CylinderGeometry(r, r, length * (b - a), 12).applyQuaternion(rot).translate(p.x, p.y, p.z),
      );
    }
    add(brass, new T.SphereGeometry(0.044, 16, 10).translate(end.x, end.y, end.z));
  }
  box(ebony, 0.735, 0.151, 0.42, 0, 1.501, -0.032, 0.065);
  box(brass, 0.578, 0.096, 0.32, 0, 1.571, -0.032, 0.048);
  for (const [finish, parts] of pieces) {
    const geometry =
      parts.length === 1 ? parts[0] : mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
    if (!geometry) throw new Error("Incompatible television geometry");
    if (parts.length > 1) for (const g of parts) g.dispose();
    model.add(new T.Mesh(geometry, finish));
  }

  let state = 0,
    alive = true,
    tilt = -0.32;
  let pointer: { id: number; x: number; angle: number } | null = null;
  function draw() {
    if (!alive) return;
    model.rotation.set(0.144, tilt, 0, "YXZ");
    model.position.set(0, -0.362, 0);
    renderer.render(scene, camera);
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h || !alive) return;
    camera.aspect = w / h;
    camera.zoom = Math.min(1.055, (1.055 * camera.aspect) / 1.41);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6, 1260 / Math.max(w, h)));
    renderer.setSize(w, h, false);
    draw();
  }
  function focus(index: number) {
    if (!alive || index === state || ![0, 1, 2].includes(index)) return;
    state = index;
    show(index);
    indicator.color.setHex(index === 2 ? 0xff2411 : 0x9affbe);
    draw();
  }
  function down(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return;
    pointer = { id: e.pointerId, x: e.clientX, angle: tilt };
    canvas.setPointerCapture(e.pointerId);
  }
  function drag(e: PointerEvent) {
    if (!pointer || e.pointerId !== pointer.id) return;
    tilt = T.MathUtils.clamp(
      pointer.angle + ((e.clientX - pointer.x) * 2.2) / canvas.clientWidth,
      -0.93,
      0.93,
    );
    draw();
  }
  function end() {
    pointer = null;
  }
  const observer = new ResizeObserver(resize);
  function dispose() {
    if (!alive) return;
    alive = false;
    observer.disconnect();
    canvas.removeEventListener("webglcontextlost", lost);
    canvas.removeEventListener("pointerdown", down);
    canvas.removeEventListener("pointermove", drag);
    canvas.removeEventListener("lostpointercapture", end);
    for (const child of model.children) if (child instanceof T.Mesh) child.geometry.dispose();
    for (const m of pieces.keys()) m.dispose();
    veneer.texture.dispose();
    signal.texture.dispose();
    reflections.dispose();
    renderer.dispose();
  }
  function lost() {
    dispose();
    onLost();
  }
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", drag);
  canvas.addEventListener("lostpointercapture", end);
  observer.observe(canvas);
  show(0);
  resize();
  return { focus, dispose };
}
