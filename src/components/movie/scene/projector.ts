import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// A fictional table projector. Its film is clear leader with abstract density
// variations. No frames of the movie or claims about its timing are encoded.
export function mountProjector(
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
  renderer.toneMappingExposure = 1.02;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(29, 1, 0.1, 45);
  camera.position.z = 10;
  const model = new T.Group();
  scene.add(model);

  const environment = new RoomEnvironment(),
    generator = new T.PMREMGenerator(renderer);
  const studio = generator.fromScene(environment, 0.04, 0.1, 100, { size: 64 });
  environment.dispose();
  generator.dispose();
  scene.environment = studio.texture;
  scene.environmentIntensity = 0.79;
  function light(color: number, power: number, x: number, y: number, z: number) {
    const l = new T.DirectionalLight(color, power);
    l.position.set(x, y, z);
    scene.add(l);
  }
  light(0xffdeaa, 3.8, -3, 6, 3);
  light(0xffb661, 4.1, -3, 4, -4);
  light(0x9fd9ff, 1.9, 4, 2, 2);
  light(0x8db7e5, 1.7, -2, -3, 1);

  const tau = Math.PI * 2;
  const surface = (color: number, metalness = 0.7, roughness = 0.34) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const gold = surface(0xdeb571, 0.82, 0.26),
    copper = surface(0xb8753b, 0.8, 0.39);
  const nickel = surface(0xd6d2bd, 0.86, 0.27),
    pewter = surface(0x7d8a85, 0.85, 0.39);
  const rubber = surface(0x171719, 0.08, 0.56),
    iron = surface(0x333837, 0.73, 0.32);
  const lacquer = surface(0x1f5555, 0.49, 0.38),
    rim = surface(0x387070, 0.55, 0.3);
  const stock = surface(0x3e2318, 0.45, 0.4),
    safety = surface(0xcc3917, 0.2, 0.29);
  const aperture = new T.MeshBasicMaterial({ color: 0xfff3cf, toneMapped: false });
  const hot = new T.MeshBasicMaterial({ color: 0xffbd55, toneMapped: false });
  let seed = 5;
  const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const texture = (size: number, paint: (x: number, y: number) => [number, number, number, number]) => {
    const pixels = new Uint8ClampedArray(size * size * 4);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) pixels.set(paint(x / size, y / size), 4 * (x + y * size));
    const t = new T.DataTexture(new Uint8Array(pixels.buffer), size, size);
    t.magFilter = T.LinearFilter;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.needsUpdate = true;
    return t;
  };
  const pits = texture(256, () => {
    const v = 255 - noise() ** 2 * 115;
    return [v, v, v, 255];
  });
  lacquer.bumpMap = pits;
  lacquer.bumpScale = 0.002;
  lacquer.map = pits;
  nickel.roughnessMap = pits;
  gold.roughnessMap = pits;

  // The cast flanges retain fine concentric machining marks. Extrusion uses
  // local XY as UV so the reflection stays aligned with each rotating spool.
  const polish = texture(384, (u, v) => {
    const x = u - 0.5,
      y = v - 0.5,
      angle = Math.atan2(y, x);
    const value =
      164 +
      64 * Math.cos(2 * angle + 0.3) +
      17 * Math.cos(6 * angle + 1.5) +
      8 * Math.sin(615 * Math.hypot(x, y)) +
      noise() * 12;
    return [value, value, value, 255];
  });
  polish.repeat.set(0.46, 0.46);
  polish.offset.set(0.5, 0.5);
  nickel.map = polish;
  const fresnel = texture(192, (u, v) => {
    const x = u - 0.5,
      y = v - 0.5,
      r = Math.hypot(x, y) * 2;
    const edge = r ** 2 * (1 + 0.35 * Math.cos(88 * r));
    const reflection = 36 * Math.exp(-85 * ((x + 0.18) ** 2 + (y - 0.32) ** 2));
    return [255, 249 - 68 * edge + reflection, 205 - 99 * edge + reflection, 255];
  });
  aperture.map = fresnel;
  aperture.color.setHex(0xffffff);

  // Batch by rigid part and material. Only the two spools and the strip move.
  type Batch = Map<T.Material, T.BufferGeometry[]>;
  const chassis: Batch = new Map();
  function add(m: T.Material, g: T.BufferGeometry, part: Batch = chassis) {
    const set = part.get(m) ?? [];
    set.push(g);
    part.set(m, set);
    return g;
  }
  function finish(batch: Batch, target: T.Group) {
    for (const [m, parts] of batch) {
      const combined = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
      if (!combined) throw Error("Incompatible projector meshes");
      target.add(new T.Mesh(combined, m));
      for (const g of parts) g.dispose();
    }
    batch.clear();
  }
  function box(m: T.Material, x: number, y: number, z: number, w: number, h: number, d: number, r = 0) {
    return add(
      m,
      (r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d)).translate(x, y, z),
    );
  }
  function disk(m: T.Material, x: number, y: number, z: number, r: number, d: number, part?: Batch) {
    add(m, new T.CylinderGeometry(r, r, d, r > 0.2 ? 48 : 20).rotateX(tau / 4).translate(x, y, z), part);
  }
  function ring(m: T.Material, r: number, w: number, x: number, y: number, z: number, part?: Batch) {
    add(m, new T.TorusGeometry(r, w, 6, r > 0.45 ? 60 : 32).translate(x, y, z), part);
  }
  function screw(x: number, y: number, z: number) {
    disk(gold, x, y, z, 0.037, 0.026);
    box(iron, 0, 0, 0, 0.052, 0.009, 0.006)
      .rotateZ(noise() * tau)
      .translate(x, y, z + 0.013);
  }

  // Cast metal frame, pedestal and rubber feet.
  for (const x of [-0.98, 1.27])
    for (const z of [-0.62, 0.31]) {
      box(rubber, x, -1.98, z, 0.42, 0.18, 0.32, 0.052);
      box(copper, x, -1.917, z, 0.4, 0.042, 0.31, 0.017);
    }
  box(iron, 0.14, -1.83, -0.15, 3.03, 0.22, 1.43, 0.094);
  box(gold, 0.14, -1.76, -0.15, 2.994, 0.055, 1.402, 0.026);
  box(lacquer, 0.14, -1.69, -0.15, 2.94, 0.152, 1.36, 0.06);
  box(lacquer, 0.21, -0.864, -0.245, 2.65, 1.7, 1.074, 0.146);
  box(gold, 0.215, -0.85, 0.266, 2.56, 1.54, 0.088, 0.044);
  box(iron, 0.215, -0.85, 0.312, 2.53, 1.5, 0.066, 0.032);
  box(rim, 0.215, -0.85, 0.348, 2.46, 1.435, 0.056, 0.027);
  box(lacquer, 0.215, -0.85, 0.38, 2.415, 1.393, 0.048, 0.024);
  box(rubber, 0.49, -0.034, -0.28, 1.4, 0.11, 0.82, 0.048);
  for (let i = 0; i < 13; i++) {
    box(iron, -0.145 + i * 0.106, 0.029, -0.28, 0.071, 0.074, 0.79, 0.023);
    box(pewter, -0.15 + i * 0.106, 0.067, -0.28, 0.015, 0.006, 0.75);
  }
  for (const x of [-0.91, 1.34]) for (const y of [-0.233, -1.465]) screw(x, y, 0.41);
  // Cooling louvers, speed selector, pilot lamp and knurled control dial.
  box(iron, 0.891, -0.864, 0.42, 0.671, 1.043, 0.044, 0.02);
  for (let i = 0; i < 11; i++) {
    const y = -0.391 - i * 0.092;
    box(rim, 0.89, y, 0.466, 0.62, 0.053, 0.085, 0.023);
    box(pewter, 0.89, y + 0.012, 0.507, 0.58, 0.013, 0.012);
  }
  disk(iron, -0.075, -0.901, 0.436, 0.471, 0.078);
  disk(gold, -0.075, -0.901, 0.477, 0.444, 0.043);
  disk(rubber, -0.075, -0.901, 0.506, 0.422, 0.026);
  for (let i = -12; i <= 12; i++) {
    const angle = i * 0.193;
    box(i === 7 ? safety : nickel, 0, 0.368, 0, 0.014, i % 3 ? 0.04 : 0.072, 0.008)
      .rotateZ(angle)
      .translate(-0.075, -0.901, 0.521);
  }
  disk(copper, -0.075, -0.901, 0.565, 0.307, 0.14);
  disk(gold, -0.075, -0.901, 0.642, 0.286, 0.063);
  disk(iron, -0.075, -0.901, 0.688, 0.259, 0.07);
  for (let i = 0; i < 36; i++)
    box(iron, 0, 0.306, 0, 0.015, 0.017, 0.127)
      .rotateZ((i * tau) / 36)
      .translate(-0.075, -0.901, 0.568);
  box(gold, 0, 0, 0, 0.106, 0.484, 0.085, 0.032).rotateZ(-0.64).translate(-0.075, -0.901, 0.75);
  box(safety, 0, 0.167, 0.04, 0.046, 0.09, 0.014).rotateZ(-0.64).translate(-0.075, -0.901, 0.75);
  for (const x of [-0.34, -0.03, 0.28]) {
    disk(iron, x, -0.29, 0.44, 0.086, 0.055);
    disk(x < -0.2 ? safety : x < 0 ? hot : nickel, x, -0.29, 0.485, 0.057, 0.044);
  }
  for (let i = 0; i < 9; i++) {
    box(iron, -1.113, -0.904, -0.68 + i * 0.073, 0.027, 1.03, 0.04, 0.01);
    box(iron, 1.536, -0.904, -0.68 + i * 0.073, 0.027, 1.03, 0.04, 0.01);
  }

  const filmZ = 0.584;
  const axleY = 1.065;
  const radii = [0.656, 0.758];
  const reels = [-1.12, 1.12].map((x, i) => {
    const reel = new T.Group(),
      plate: Batch = new Map();
    model.add(reel);
    reel.position.set(x, axleY, filmZ);
    const armAngle = x < 0 ? 0.575 : -0.575;
    for (const side of [-0.67, 0.04]) {
      box(lacquer, 0, 0, 0, 0.256, 1.67, 0.17, 0.07)
        .rotateZ(armAngle)
        .translate(x * 0.65, 0.466, side);
      box(gold, 0, 0, 0, 0.049, 1.42, 0.022, 0.01)
        .rotateZ(armAngle)
        .translate(x * 0.65, 0.466, side + 0.086);
    }
    disk(iron, x, axleY, -0.25, 0.182, 1.096);
    disk(gold, x, axleY, 0.216, 0.13, 0.33);
    const unit = radii[i];
    disk(stock, 0, 0, 0, unit, 0.277, plate);
    for (let j = 0.302; j < unit; j += 0.035) ring(j < 0.48 ? iron : copper, j, 0.003, 0, 0, 0.139, plate);
    const flange = new T.Shape();
    flange.absarc(0, 0, 1.033, 0, tau, false);
    for (let k = 0; k < 6; k++) {
      const angle = (k * tau) / 6,
        hx = 0.628 * Math.sin(angle),
        hy = 0.628 * Math.cos(angle);
      const hole = new T.Path();
      hole.absarc(hx, hy, 0.259, 0, tau, true);
      flange.holes.push(hole);
      ring(pewter, 0.271, 0.011, hx, hy, 0.207, plate);
      disk(copper, hx * 0.453, hy * 0.453, 0.205, 0.03, 0.021, plate);
    }
    const casting = new T.ExtrudeGeometry(flange, {
      depth: 0.027,
      curveSegments: 16,
      bevelSegments: 2,
      bevelSize: 0.013,
      bevelThickness: 0.012,
    });
    add(nickel, casting.clone().translate(0, 0, 0.16), plate);
    add(pewter, casting.translate(0, 0, -0.186), plate);
    for (const z of [-0.178, 0.181]) {
      ring(gold, 1.027, 0.023, 0, 0, z, plate);
      ring(iron, 0.96, 0.007, 0, 0, z + 0.02, plate);
    }
    disk(gold, 0, 0, 0.208, 0.231, 0.045, plate);
    disk(iron, 0, 0, 0.25, 0.19, 0.075, plate);
    disk(copper, 0, 0, 0.29, 0.118, 0.053, plate);
    disk(gold, 0, 0, 0.32, 0.085, 0.043, plate);
    disk(rubber, 0, 0, 0.344, 0.033, 0.007, plate);
    finish(plate, reel);
    return reel;
  });

  // One continuous strip. The texture and both take-up axles advance by
  // the same linear distance, even though their winding diameters differ.
  function roller(x: number, y: number, r: number) {
    disk(pewter, x, y, 0.36, 0.078, 0.515);
    disk(iron, x, y, filmZ, r, 0.31);
    disk(gold, x, y, filmZ + 0.16, r + 0.01, 0.033);
    disk(rubber, x, y, filmZ + 0.182, r * 0.66, 0.034);
    disk(nickel, x, y, filmZ + 0.212, r * 0.36, 0.051);
  }
  const route = new T.Path();
  route.moveTo(-1.776, axleY);
  route.lineTo(-1.776, -0.166);
  route.absarc(-1.64, -0.166, 0.136, Math.PI, 1.5 * Math.PI, false);
  roller(-1.64, -0.166, 0.136);
  route.lineTo(-1.02, -0.302);
  route.absarc(-1.02, -0.46, 0.158, 0.5 * Math.PI, 0, true);
  roller(-1.02, -0.46, 0.158);
  route.lineTo(-0.862, -1.29);
  route.absarc(-0.703, -1.29, 0.159, Math.PI, 1.5 * Math.PI, false);
  roller(-0.703, -1.29, 0.159);
  route.lineTo(1.694, -1.449);
  route.absarc(1.694, -1.265, 0.184, -0.5 * Math.PI, 0, false);
  roller(1.694, -1.265, 0.184);
  route.lineTo(1.878, axleY);
  box(iron, 1.516, -1.265, 0.305, 0.522, 0.163, 0.148, 0.06);
  box(iron, -1.279, -0.166, 0.162, 0.842, 0.183, 0.16, 0.069);
  const tape = texture(128, (u, v) => {
    const perforated = ((u > 0.045 && u < 0.161) || (u > 0.839 && u < 0.955)) && (v * 4) % 1 < 0.62;
    if (perforated) return [0, 0, 0, 0];
    const edge = u < 0.19 || u > 0.81 || v < 0.044;
    return edge ? [227, 168, 75, 255] : [115, 59, 19, 255];
  });
  const points = route.getSpacedPoints(140);
  const strip = new T.PlaneGeometry(0.276, 1, 1, points.length - 1);
  const p = strip.getAttribute("position");
  points.forEach(({ x, y }, i) => {
    p.setXYZ(i * 2, x, y, filmZ - 0.138);
    p.setXYZ(i * 2 + 1, x, y, filmZ + 0.138);
  });
  strip.computeVertexNormals();
  tape.repeat.y = route.getLength() / 0.342;
  tape.colorSpace = T.SRGBColorSpace;
  add(
    new T.MeshStandardMaterial({
      map: tape,
      side: T.DoubleSide,
      alphaTest: 0.47,
      roughness: 0.36,
      metalness: 0.48,
    }),
    strip,
  );

  // The lens points down the local negative X axis.
  const gateY = -0.871;
  function barrel(m: T.Material, x: number, r: number, w: number) {
    add(m, new T.CylinderGeometry(r, r, w, 54).rotateZ(Math.PI / 2).translate(x, gateY, filmZ));
  }
  box(iron, -0.89, gateY, filmZ, 0.23, 0.543, 0.541, 0.067);
  barrel(copper, -1.08, 0.296, 0.233);
  barrel(iron, -1.45, 0.329, 0.618);
  barrel(gold, -1.338, 0.345, 0.051);
  for (let i = 0; i < 17; i++) barrel(pewter, -1.418 - i * 0.022, 0.343, 0.012);
  barrel(copper, -1.86, 0.367, 0.184);
  barrel(iron, -2.047, 0.41, 0.226);
  barrel(gold, -2.158, 0.424, 0.04);
  barrel(iron, -2.205, 0.407, 0.058);
  barrel(hot, -2.232, 0.341, 0.012);
  barrel(aperture, -2.233, 0.314, 0.016);
  for (const r of [0.322, 0.36, 0.404]) {
    add(
      r === 0.36 ? gold : copper,
      new T.TorusGeometry(r, 0.008, 5, 50).rotateY(tau / 4).translate(-2.24, gateY, filmZ),
    );
  }
  finish(chassis, model);
  // Fade a luminous column into the air near the lens. A separate, camera-facing
  // scatter disk lets the viewer look directly into the projector on the pause.
  const beamSurface = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
      varying vec2 st;
      void main(){st=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader: `
      varying vec2 st;
      void main(){
        float d=1.-st.x;
        float y=abs(st.y*2.-1.);
        float f=y/(.28+.72*d);
        float beam=(1.-smoothstep(.65,1.,f))*.14+.48*exp(-4.*f*f);
        float a=beam*(1.-smoothstep(-.2,.98,d))*smoothstep(0.,.068,d);
        gl_FragColor=vec4(1.,.844,.535,a);
      }
    `,
  });
  const beam = new T.Mesh(new T.PlaneGeometry(1.81, 2.25), beamSurface);
  beam.position.set(-3.147, gateY, filmZ);
  model.add(beam);
  const scatter = texture(128, (u, v) => {
    const d = Math.hypot(u - 0.5, v - 0.5) * 2;
    return [255, 170, 57, 255 * (0.68 * Math.exp(-d * d * 6) + 0.32 * Math.max(0, 1 - d) ** 2)];
  });
  const halo = new T.Sprite(
    new T.SpriteMaterial({ map: scatter, depthWrite: false, depthTest: false, toneMapped: false }),
  );
  halo.position.set(-2.31, gateY, filmZ);
  halo.renderOrder = 2;
  model.add(halo);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const angles = [0.555, 0.034, 1.093],
    scale = [1, 1.075, 0.963];
  let yaw = angles[0],
    zoom = scale[0],
    distance = 0,
    frame = 0,
    alive = true,
    active = 0;
  let pointer: { id: number; x: number; yaw: number; dragging: boolean } | null = null;
  function paint() {
    if (!alive) return;
    const frontal = Math.sin(yaw);
    model.rotation.set(0.16 - 0.085 * frontal, yaw, 0, "XYZ");
    model.position.set(0.085 - 0.268 * frontal, 0.015, -0.2);
    camera.zoom = zoom * Math.min(1, camera.aspect / 1.26);
    camera.updateProjectionMatrix();
    reels[0].rotation.z = 0.275 + distance / radii[0];
    reels[1].rotation.z = 0.018 + distance / radii[1];
    tape.offset.y = distance / 0.342;
    halo.scale.setScalar(1.82 + 1.86 * frontal ** 4);
    halo.material.opacity = 0.36 + 0.23 * frontal;
    renderer.render(scene, camera);
  }
  function resize() {
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height || !alive) return;
    camera.aspect = width / height;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65, 1280 / Math.max(width, height)));
    renderer.setSize(width, height, false);
    paint();
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }
  function focus(index: number, immediate = false) {
    if (!alive || !Number.isInteger(index) || index < 0 || index >= angles.length) return;
    stop();
    active = index;
    end();
    if (immediate) {
      yaw = angles[index];
      zoom = scale[index];
      distance = index === 0 ? 0 : 5.23;
      paint();
      return;
    }
    const a = yaw,
      b = zoom,
      start = performance.now(),
      offset = distance;
    function turn(now: number) {
      if (!alive) return;
      const duration = index === 1 ? 4150 : 800;
      const t = reduce.matches ? 1 : T.MathUtils.clamp((now - start) / duration, 0, 1);
      const eased = T.MathUtils.smootherstep(t * duration, 0, 800);
      yaw = T.MathUtils.lerp(a, angles[index], eased);
      zoom = T.MathUtils.lerp(b, scale[index], eased);
      if (reduce.matches) distance = index === 0 ? 0 : 5.23;
      else if (index === 1) distance = offset + 5.23 * (t - Math.sin(t * tau) / tau);
      paint();
      frame = t < 1 ? requestAnimationFrame(turn) : 0;
    }
    if (reduce.matches) turn(start);
    else if (index === 1 || a !== angles[index] || b !== scale[index]) frame = requestAnimationFrame(turn);
  }
  function pause() {
    if (!frame) return;
    if (document.hidden || reduce.matches) {
      stop();
      yaw = angles[active];
      zoom = scale[active];
      if (!document.hidden) paint();
    }
  }
  function visibility() {
    if (document.hidden) {
      end();
      pause();
    } else paint();
  }
  function down(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return;
    pointer = { id: e.pointerId, x: e.clientX, yaw, dragging: false };
    canvas.setPointerCapture(e.pointerId);
  }
  function drag(e: PointerEvent) {
    if (!pointer || e.pointerId !== pointer.id || !canvas.clientWidth) return;
    if (!pointer.dragging) {
      if (Math.abs(e.clientX - pointer.x) < 5) return;
      pointer.dragging = true;
      pointer.yaw = yaw;
      stop();
    }
    yaw = T.MathUtils.clamp(
      pointer.yaw + ((e.clientX - pointer.x) * 2.65) / canvas.clientWidth,
      -0.18,
      1.48,
    );
    paint();
  }
  function end() {
    if (pointer && canvas.hasPointerCapture(pointer.id)) canvas.releasePointerCapture(pointer.id);
    pointer = null;
  }
  const oldTouch = canvas.style.touchAction;
  canvas.style.touchAction = "pan-y pinch-zoom";
  const observer = new ResizeObserver(resize);
  function dispose() {
    if (!alive) return;
    alive = false;
    observer.disconnect();
    stop();
    end();
    document.removeEventListener("visibilitychange", visibility);
    reduce.removeEventListener("change", pause);
    canvas.removeEventListener("webglcontextlost", lost);
    canvas.removeEventListener("pointerdown", down);
    canvas.removeEventListener("pointermove", drag);
    canvas.removeEventListener("lostpointercapture", end);
    canvas.style.touchAction = oldTouch;
    const mats = new Set<T.Material>();
    model.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        mats.add(o.material);
      }
    });
    for (const m of mats) m.dispose();
    halo.material.dispose();
    pits.dispose();
    polish.dispose();
    fresnel.dispose();
    tape.dispose();
    scatter.dispose();
    studio.dispose();
    renderer.dispose();
  }
  function lost() {
    dispose();
    onLost();
  }
  document.addEventListener("visibilitychange", visibility);
  reduce.addEventListener("change", pause);
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", drag);
  canvas.addEventListener("lostpointercapture", end);
  observer.observe(canvas);
  resize();
  return { focus, dispose };
}
