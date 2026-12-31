import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// A fictional cinema row, seen from the screen. The neighbouring seat shares
// the centre arm. The torn ticket is on the underside of the hinged seat.
export function mountSeat(canvas: HTMLCanvasElement, onLost: () => void) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(26, 1, 0.1, 40);
  camera.position.z = 10.1;
  const pmrem = new T.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const studio = pmrem.fromScene(room, 0.04, 0.1, 100, { size: 64 });
  pmrem.dispose();
  room.dispose();
  scene.environment = studio.texture;
  scene.environmentIntensity = 0.41;
  function light(color: number, power: number, x: number, y: number, z: number) {
    const source = new T.DirectionalLight(color, power);
    source.position.set(x, y, z);
    scene.add(source);
    return source;
  }
  light(0xfff0d7, 2.35, -4, 6, 3);
  light(0xffc475, 6.42, 3, 3, -5);
  light(0x8bc4ff, 2.74, -3, 1, -3);
  light(0xffd5a5, 0.41, 2, -3, 3);
  const aisle = light(0xffdca5, 0, 1, 3, 1.8);
  const row = new T.Group();
  scene.add(row);

  const textures = new Set<T.Texture>();
  function paint(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
    const sheet = document.createElement("canvas");
    sheet.width = w;
    sheet.height = h;
    const c = sheet.getContext("2d");
    if (!c) throw Error("Missing drawing surface");
    draw(c);
    const map = new T.CanvasTexture(sheet);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    textures.add(map);
    return map;
  }

  let state = 8;
  const noise = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  function grain(cloth: boolean) {
    return paint(512, 512, (c) => {
      const px = c.createImageData(512, 512);
      const lines = Array.from({ length: 544 }, () => noise() * 40);
      for (let y = 0; y < 512; y++) {
        const ripple = 7 * Math.sin(y / 65) + Math.cos(y / 25) * 2;
        for (let x = 0; x < 512; x++) {
          const u = x + ripple * Math.sin(x / 54 + y / 28);
          const f = lines[Math.floor(u + 16)] + Math.cos(u / 4) * 13 + noise() * 9;
          const i = 4 * (y * 512 + x);
          const v = 182 + noise() * 65;
          px.data[i] = cloth ? v : 66 + f;
          px.data[i + 1] = cloth ? v : 23 + f * 0.54;
          px.data[i + 2] = cloth ? v : 11 + f * 0.31;
          px.data[i + 3] = 255;
        }
      }
      c.putImageData(px, 0, 0);
    });
  }
  const tau = Math.PI * 2;
  const satin = (color: number, metalness: number, roughness: number) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const brass = satin(0xe4b665, 0.82, 0.29);
  const bronze = satin(0xa26438, 0.78, 0.36);
  const iron = satin(0x202428, 0.62, 0.42);
  const welting = satin(0x7a1025, 0, 0.56);
  const walnut = new T.MeshStandardMaterial({ map: grain(false), roughness: 0.32, metalness: 0.12 });
  const cloth = grain(true);
  const velvet = new T.MeshPhysicalMaterial({
    map: cloth,
    vertexColors: true,
    roughness: 0.94,
    sheen: 0.54,
    sheenRoughness: 0.62,
    sheenColor: 0xd04344,
    bumpMap: cloth,
    bumpScale: 0.00037,
  });

  // One draw per finish on each rigid part. Both chairs share the geometry.
  const parts = new Map<T.Material, T.BufferGeometry[]>();
  function add(m: T.Material, g: T.BufferGeometry) {
    if (!parts.has(m)) parts.set(m, []);
    parts.get(m)!.push(g);
    return g;
  }
  function assemble() {
    const group = new T.Group();
    for (const [m, list] of parts) {
      const geometry =
        list.length === 1 ? list[0] : mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)));
      group.add(new T.Mesh(geometry, m));
    }
    parts.clear();
    return group;
  }
  function block(m: T.Material, x: number, y: number, z: number, w: number, h: number, d: number, r: number) {
    return add(m, new RoundedBoxGeometry(w, h, d, 2, r).translate(x, y, z));
  }
  function link(m: T.Material, points: T.Vector3[], thickness: number, loop = false) {
    const line = new T.CatmullRomCurve3(points, loop);
    return add(m, new T.TubeGeometry(line, Math.max(12, points.length), thickness, 6, loop));
  }
  const { smootherstep, lerp } = T.MathUtils;
  const outline = Array.from({ length: 4 * 28 }, (_, i) => {
    const d = -1 + ((i % 28) / 28) * 2;
    return [
      [d, -1],
      [1, d],
      [-d, 1],
      [-1, -d],
    ][Math.floor(i / 28)];
  });

  // Build two moulded walnut shells in their own XY planes. A wide crown
  // on the backrest and a rolled front on the seat follow the same patterns.
  function cushion(back: boolean) {
    const w = back ? 1.054 : 0.998;
    const h = back ? 1.224 : 0.752;
    const curve = (x: number) => (back ? 0.129 * x * x : 0);
    const point = (x: number, y: number, z: number) => {
      const corner = (x * y) ** 6;
      const u = w * x * (1 - corner * 0.076 - (back ? 0.025 * (1 - y) : 0));
      const v = h * y * (1 - corner * 0.094) - (back ? (y + 1) * 0.098 * x * x : 0);
      return new T.Vector3(u, v, curve(u) + z);
    };
    // A flat extruded cap creates triangular highlights when bent. Sample
    // both surfaces and the bevel independently along the curved plywood.
    function shell(front: boolean) {
      const panel = new T.PlaneGeometry(2, 2, 28, 14);
      const positions = panel.getAttribute("position");
      for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i) * (front ? 1 : -1);
        const p = point(x, positions.getY(i), front ? 0.006 : -0.15);
        positions.setXYZ(i, p.x, p.y, p.z);
      }
      panel.computeVertexNormals();
      add(walnut, panel);
    }
    shell(false);
    shell(true);
    const profile = [
      [1, 0.006],
      [1.01, 0.001],
      [1.018, -0.014],
      [1.018, -0.13],
      [1.01, -0.145],
      [1, -0.15],
    ];
    const edge = new T.PlaneGeometry(1, 1, outline.length, profile.length - 1);
    const points = edge.getAttribute("position");
    const uv = edge.getAttribute("uv");
    for (let i = 0; i < points.count; i++) {
      const [scale, depth] = profile[Math.floor(i / (outline.length + 1))];
      const j = i % (outline.length + 1);
      const [x, y] = outline[j % outline.length];
      const p = point(x * scale, y * scale, depth);
      points.setXYZ(i, p.x, p.y, p.z);
      uv.setXY(i, 0.36 - depth, j / outline.length);
    }
    edge.computeVertexNormals();
    add(walnut, edge);
    function trim(m: T.Material, scale: number, z: number, r: number) {
      link(
        m,
        outline.map(([x, y]) => point(x * scale, y * scale, z)),
        r,
        true,
      );
    }
    trim(brass, 1.014, -0.007, 0.015);
    trim(brass, 0.969, 0.012, 0.009);
    trim(bronze, 0.96, -0.145, 0.019);
    trim(brass, 0.9, -0.149, 0.007);
    trim(welting, 0.933, 0.04, 0.021);
    // Stitched channels sink into the padding. Near the upper edge the
    // flutes stop at a single curved seam running beneath the seat number.
    const wool = new T.PlaneGeometry(2, 2, 112, back ? 58 : 36);
    const p = wool.getAttribute("position");
    const tint = new T.BufferAttribute(new Float32Array(p.count * 3), 3);
    const red = new T.Color(0x9c0e29);
    function stitch(u: number, v: number) {
      const x = u * 0.935;
      const y = v * 0.929;
      const seamY = 0.59 - 0.045 * u * u;
      const channel = Math.pow(Math.cos(u * 3.5 * Math.PI), 2);
      const stripe = 1 - smootherstep(v - seamY, -0.18, 0.01);
      const seam = back ? Math.exp(-(((v - seamY) * 33) ** 2)) : 0;
      const tuft = stripe * (1 - channel ** 0.42) + seam;
      const rim = ((1 - u ** 10) * (1 - v ** 10)) ** 0.43;
      const crown = back ? 0.239 - 0.015 * v : 0.3;
      const z = 0.032 + rim * (crown - tuft * 0.063);
      const ambient = smootherstep(v, -1, 0.12) * (back ? 0.78 : -0.73) + (back ? 0.22 : 1);
      const inset = (back ? 0.14 : 0.4) * smootherstep(Math.abs(u), 0.43, 0.98);
      const luminance = ambient * (0.22 + rim * 0.78) * (1 - 0.57 * tuft) * (1 - inset);
      return { vertex: point(x, y, z), luminance };
    }
    for (let i = 0; i < p.count; i++) {
      const { vertex, luminance } = stitch(p.getX(i), p.getY(i));
      p.setXYZ(i, vertex.x, vertex.y, vertex.z);
      tint.setXYZ(i, red.r * luminance, red.g * luminance, red.b * luminance);
    }
    wool.setAttribute("color", tint);
    wool.computeVertexNormals();
    add(velvet, wool);
    if (back) {
      for (let i = 0; i < 6; i++) {
        const u = (2 * i - 5) / 7;
        const { vertex } = stitch(u, 0.47 - 0.045 * u * u);
        add(welting, new T.SphereGeometry(0.038, 12, 8).translate(vertex.x, vertex.y, vertex.z + 0.023));
      }
    }
  }

  cushion(true);
  for (const sign of [-1, 1]) {
    const x = sign * 0.854;
    const z = 0.129 * x * x - 0.163;
    block(iron, x, -0.71, z, 0.108, 0.71, 0.063, 0.03);
    for (const y of [-0.926, -0.694, -0.433]) {
      add(brass, new T.SphereGeometry(0.026, 10, 7).translate(x, y, z - 0.032));
    }
    link(
      bronze,
      [
        new T.Vector3(x, -0.917, z - 0.017),
        new T.Vector3(sign * 0.989, -0.914, z),
        new T.Vector3(sign * 1.07, -0.91, 0.101),
      ],
      0.026,
    );
  }
  const backrest = assemble();
  backrest.position.set(0, 0.64, -0.9);
  backrest.rotation.x = -0.125;
  cushion(false);
  const seat = assemble();
  seat.position.y = -0.64;
  const hinge = new T.Group();
  hinge.add(seat);
  hinge.position.set(0, -0.558, -0.305);

  // The repeated aisle end is a fluted brass and black enamel casting.
  const pitch = 2.286;
  function axle(m: T.Material, x: number, y: number, z: number, r: number, depth: number) {
    add(m, new T.CylinderGeometry(r, r, depth, 40).rotateZ(Math.PI / 2).translate(x, y, z));
  }
  function upright(m: T.Material, points: number[][], thickness: number, x: number) {
    const face = new T.Shape(points.map(([y, z]) => new T.Vector2(-z, y)));
    const shape = new T.ExtrudeGeometry(face, {
      depth: thickness,
      bevelThickness: 0.014,
      bevelSize: 0.016,
      bevelSegments: 3,
    });
    add(m, shape.rotateY(Math.PI / 2).translate(x - thickness / 2, 0, 0));
  }
  block(iron, 0, -1.725, 0, 0.28, 0.126, 1.67, 0.06);
  block(bronze, 0, -1.66, 0, 0.242, 0.037, 1.52, 0.016);
  block(iron, 0, -1.61, 0, 0.215, 0.082, 1.44, 0.024);
  upright(
    iron,
    [
      [-1.6, -0.61],
      [-1.6, 0.61],
      [-1.29, 0.43],
      [-0.5, 0.65],
      [-0.1, 0.91],
      [0.07, 0.91],
      [0.08, -0.69],
      [-0.67, -0.65],
      [-1.3, -0.433],
    ],
    0.145,
    0,
  );
  block(bronze, 0, 0.076, 0.09, 0.233, 0.101, 1.944, 0.047);
  block(brass, 0, 0.128, 0.09, 0.293, 0.044, 2.012, 0.02);
  block(walnut, 0, 0.204, 0.09, 0.325, 0.166, 2.115, 0.083);
  for (const side of [-1, 1]) {
    const x = 0.112 * side;
    upright(
      walnut,
      [
        [-1.54, -0.35],
        [-1.54, 0.35],
        [-1.27, 0.308],
        [-0.53, 0.493],
        [-0.064, 0.755],
        [-0.064, -0.534],
      ],
      0.022,
      side * 0.092,
    );
    link(
      brass,
      [
        new T.Vector3(x, -1.49, -0.31),
        new T.Vector3(x, -1.25, -0.255),
        new T.Vector3(x, -0.535, -0.473),
        new T.Vector3(x, -0.111, -0.46),
      ],
      0.018,
    );
    for (let j = 0; j < 5; j++) {
      const z = 0.089 + 0.084 * j;
      link(
        j % 2 === 0 ? brass : bronze,
        [
          new T.Vector3(x, -1.5, -0.118 + j * 0.075),
          new T.Vector3(x, -1.11, z * 0.6 - 0.027),
          new T.Vector3(x, -0.55, z),
          new T.Vector3(x, -0.15, z * 1.61),
        ],
        j === 2 ? 0.024 : 0.011,
      );
    }
    axle(bronze, x, -0.56, -0.305, 0.222, 0.076);
    axle(brass, x * 1.36, -0.56, -0.305, 0.18, 0.017);
    axle(iron, x * 1.48, -0.56, -0.305, 0.143, 0.012);
    axle(brass, x * 1.59, -0.56, -0.305, 0.079, 0.045);
  }
  // Gilt studs and lacquered fascia on the aisle side.
  for (const z of [-0.495, 0.56]) {
    for (const x of [-0.122, 0.122]) {
      add(brass, new T.SphereGeometry(0.026, 10, 7).translate(x, -0.164, z));
    }
  }
  block(iron, 0, -0.027, 0.924, 0.155, 0.13, 0.025, 0.012);
  block(brass, 0, -0.015, 0.943, 0.086, 0.056, 0.013, 0.006);
  const end = assemble();
  end.position.x = -pitch / 2;
  const other = end.clone();
  other.position.x = pitch / 2;
  const chair = new T.Group();
  chair.add(hinge, backrest, end);
  hinge.rotation.x = -Math.PI / 2;
  const neighbour = chair.clone();
  neighbour.position.x = -pitch;
  chair.add(other);
  row.add(neighbour, chair);

  function number(n: string, parent: T.Group) {
    const map = paint(256, 160, (c) => {
      c.fillStyle = "#ebc583";
      c.fillRect(0, 0, 256, 160);
      c.fillStyle = "#301e15";
      c.beginPath();
      c.ellipse(128, 80, 119, 71, 0, 0, tau);
      c.fill();
      c.fillStyle = "#ffda8b";
      c.font = "bold 129px Georgia, serif";
      c.textAlign = "center";
      c.fillText(n, 128, 123);
    });
    const plate = new T.Mesh(
      new T.CircleGeometry(0.161, 50).scale(1, 0.625, 1),
      new T.MeshStandardMaterial({ map, roughness: 0.38, metalness: 0.31 }),
    );
    plate.position.set(0, 1.517, -0.736);
    plate.rotation.x = -0.15;
    parent.add(plate);
  }
  number("7", neighbour);
  number("8", chair);

  // Perforations and notches are cut from the same alpha-tested stock.
  const ticket = paint(768, 384, (c) => {
    c.fillStyle = "#ffe4ab";
    c.fillRect(0, 0, 768, 384);
    c.fillStyle = "#833723";
    c.fillRect(20, 20, 728, 344);
    const stock = c.createLinearGradient(0, 0, 768, 384);
    stock.addColorStop(0, "#dbab74");
    stock.addColorStop(0.52, "#ffe4ac");
    stock.addColorStop(1, "#e5ba7b");
    c.fillStyle = stock;
    c.fillRect(27, 27, 714, 330);
    for (let i = 0; i < 7500; i++) {
      c.fillStyle = i % 2 ? "#70320521" : "#fffcdb52";
      c.fillRect(noise() * 768, noise() * 384, 1 + 3 * noise(), 1);
    }
    c.strokeStyle = "#8c5227a3";
    c.lineWidth = 2;
    c.strokeRect(38, 38, 692, 308);
    c.beginPath();
    c.moveTo(330, 215);
    c.lineTo(330, 296);
    c.stroke();
    c.font = "bold 117px Georgia, serif";
    c.textAlign = "center";
    c.fillStyle = "#61251b";
    c.fillText("MOVIE", 380, 149);
    c.fillRect(97, 178, 572, 5);
    c.font = "bold 64px Arial, sans-serif";
    c.fillText("РЯД 01", 195, 279);
    c.fillText("МЕСТО 08", 524, 279);
    c.globalCompositeOperation = "destination-out";
    for (const x of [0, 768]) {
      for (let y = 0; y <= 384; y += 24) {
        c.beginPath();
        c.arc(x, y, y === 192 ? 40 : 7, 0, tau);
        c.fill();
      }
    }
    c.beginPath();
    c.arc(87, 100, 19, 0, tau);
    c.fill();
  });
  const paper = new T.Mesh(
    new T.PlaneGeometry(1.642, 0.821),
    new T.MeshStandardMaterial({ map: ticket, alphaTest: 0.5, roughness: 0.87 }),
  );
  const stored = new T.Quaternion().setFromEuler(new T.Euler(Math.PI, 0, -0.077));
  const held = new T.Quaternion().setFromEuler(new T.Euler(-0.15, 0.21, 0.138));
  const destination = new T.Vector3();
  scene.add(paper);

  const shade = paint(128, 128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "#000000e0");
    gradient.addColorStop(0.51, "#08020098");
    gradient.addColorStop(1, "#08020000");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  });
  const shadow = new T.Mesh(
    new T.PlaneGeometry(3.92, 3.6).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }),
  );
  shadow.position.y = -1.794;
  chair.add(shadow);
  neighbour.add(shadow.clone());

  // Fade the empty place into the transparent stage as a single silhouette.
  // Premultiplied writes with normal depth testing hide its internal surfaces.
  const secondary = new Set<T.Material>();
  neighbour.traverse((node) => {
    if (node instanceof T.Mesh) {
      node.material = node.material.clone();
      if (!node.material.transparent) {
        node.material.blending = T.NoBlending;
        node.material.premultipliedAlpha = true;
        node.material.transparent = true;
      }
      secondary.add(node.material);
    }
  });
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  // Distinct changes of emphasis: a single chair, a shared armrest and
  // a folded seat. A turn returns the ticket to its place under the seat.
  let pair = 0,
    up = 0,
    offset = 0,
    frame = 0,
    index = 0,
    alive = true;
  function draw() {
    const read = smootherstep(up, 0.41, 1) * (1 - smootherstep(Math.abs(offset), 0, 0.96));
    const spread = smootherstep(camera.aspect, 0.91, 1.54);
    const yaw = -0.593 + 0.774 * pair + 1.089 * up + offset;
    row.rotation.set(0.217 - pair * 0.024 - up * 0.183, yaw, 0);
    row.position.set(0.834 * read * spread, 0.116 - 0.09 * up, 0);
    row.translateX((pair * pitch) / 2);
    hinge.rotation.x = -Math.PI / 2 - 1.41 * up;
    neighbour.visible = pair > 0;
    for (const m of secondary) m.opacity = smootherstep(pair, 0.15, 0.92);
    aisle.intensity = up * 2.5;
    // Give the nearest corner of a rotated pair room to clear the viewport.
    const clearance = 0.096 * Math.abs(Math.sin(offset)) * pair;
    camera.zoom = Math.min(1.01 + 0.035 * up - clearance, camera.aspect / (0.88 + 0.425 * pair));
    seat.getWorldQuaternion(paper.quaternion);
    paper.quaternion.multiply(stored).slerp(held, read);
    destination.set(-0.444 * spread, -0.29, 5.41);
    paper.position.set(0, -0.02, -0.155).applyMatrix4(seat.matrixWorld).lerp(destination, read);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h || !alive) return;
    camera.aspect = w / h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8, 1280 / Math.max(w, h)));
    renderer.setSize(w, h, false);
    draw();
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }
  function settle() {
    stop();
    pair = Number(index === 1);
    up = Number(index === 2);
    offset = 0;
    if (!document.hidden) draw();
  }
  function animate(angle: number, instant: boolean) {
    if (!alive) return;
    stop();
    const from = pair,
      tilt = up,
      spin = offset,
      start = performance.now();
    const to = Number(index === 1),
      lift = Number(index === 2);
    if (from === to && tilt === lift && spin === angle) {
      if (reduce.matches) draw();
      return;
    }
    const duration = angle ? 340 : tilt !== lift ? 1060 : 810;
    function tick(now: number) {
      if (!alive) return;
      const t =
        instant || reduce.matches || document.hidden ? 1 : T.MathUtils.clamp((now - start) / duration, 0, 1);
      const travel = smootherstep(t, 0, 1);
      offset = lerp(spin, angle, travel);
      pair = lerp(from, to, travel);
      up = lerp(tilt, lift, smootherstep(t, 0.08, 0.92));
      if (!document.hidden) draw();
      frame = t < 1 ? requestAnimationFrame(tick) : 0;
    }
    if (instant || reduce.matches || document.hidden) tick(start);
    else frame = requestAnimationFrame(tick);
  }
  const observer = new ResizeObserver(resize);
  function dispose() {
    if (!alive) return;
    alive = false;
    stop();
    observer.disconnect();
    reduce.removeEventListener("change", settle);
    document.removeEventListener("visibilitychange", settle);
    canvas.removeEventListener("webglcontextlost", lost);
    const mats = new Set<T.Material>();
    const geometries = new Set<T.BufferGeometry>();
    scene.traverse((node) => {
      if (node instanceof T.Mesh) {
        mats.add(node.material);
        geometries.add(node.geometry);
      }
    });
    for (const g of geometries) g.dispose();
    for (const m of mats) m.dispose();
    for (const t of textures) t.dispose();
    studio.dispose();
    renderer.dispose();
  }
  function lost() {
    dispose();
    onLost();
  }
  reduce.addEventListener("change", settle);
  document.addEventListener("visibilitychange", settle);
  canvas.addEventListener("webglcontextlost", lost);
  observer.observe(canvas);
  resize();
  return {
    focus(i: number, immediate = false) {
      if (!alive || !Number.isInteger(i) || i < 0 || i > 2) return;
      index = i;
      animate(0, immediate);
    },
    turn(angle: number, immediate: boolean) {
      if (Number.isFinite(angle)) animate(T.MathUtils.degToRad(angle), immediate);
    },
    dispose,
  };
}
