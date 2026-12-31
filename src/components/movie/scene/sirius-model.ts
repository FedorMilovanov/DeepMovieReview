import type { BufferGeometry, Group, MeshStandardMaterial, MeshStandardMaterialParameters } from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Original still-life illustration. Optical axis +Z, label facing +X.
 * All surfaces, including the lettering, are drawn locally. No font or media
 * requests, lights, animation clocks or film stills belong to the model.
 */
export function createLamp(THREE: typeof import("three")): Group {
  const T = THREE;
  const root = new T.Group();
  root.name = "Sirius";
  const pi = Math.PI;
  const tau = 2 * pi;

  // Seed the imperfections so that the printed fallback and live model agree.
  let seed = 924;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function paint(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Cannot prepare the lamp finish");
    draw(ctx);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }

  const enamelMap = paint(1024, 256, (c) => {
    c.fillStyle = "#0e3c9f";
    c.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 19000; i++) {
      c.fillStyle = i % 2 ? "#e5f4ff11" : "#030a2426";
      c.fillRect(rand() * 1024, rand() * 256, 0.4 + rand() * 1.7, rand() * 1.5);
    }
    for (let i = 0; i < 160; i++) {
      const x = rand() * 1024;
      const y = (i % 2 ? 51 : 137) + (rand() - 0.5) * 12;
      const w = 1 + rand() ** 3 * 10;
      c.fillStyle = "#0e285b";
      c.fillRect(x, y, w, 1 + rand() * 2);
      c.fillStyle = "#c5b9a2c0";
      c.fillRect(x, y, w * 0.85, 0.3 + rand());
    }
  });

  // Staggered punched vents, with a bright turned lip and recessed core.
  // A mipmapped surface keeps the lattice stable at thumbnail sizes.
  const grilleMap = paint(1536, 192, (c) => {
    c.fillStyle = "#969590";
    c.fillRect(0, 0, 1536, 192);
    for (let y = 0; y < 192; y++) {
      c.fillStyle = y % 2 ? "#f8edd524" : "#362e2814";
      c.fillRect(0, y, 1536, 1);
    }
    for (let row = 0; row < 14; row++) {
      const y = 5 + row * 14;
      for (let x = (row % 2) * 8; x <= 1536; x += 16) {
        for (const [dy, r, color] of [
          [1, 6.6, "#eee5d3"],
          [-0.6, 6.6, "#514d45"],
          [0, 5.8, "#05070a"],
        ] as const) {
          c.beginPath();
          c.arc(x, y + dy, r, 0, tau);
          c.fillStyle = color;
          c.fill();
        }
      }
    }
    const ambient = c.createLinearGradient(0, 0, 0, 192);
    ambient.addColorStop(0, "#030813bb");
    ambient.addColorStop(0.15, "#03081300");
    ambient.addColorStop(0.73, "#03081300");
    ambient.addColorStop(1, "#030813cc");
    c.fillStyle = ambient;
    c.fillRect(0, 0, 1536, 192);
  });

  const tapeMap = paint(640, 288, (c) => {
    c.beginPath();
    c.moveTo(12, 12);
    for (let x = 12; x <= 628; x += 4) c.lineTo(x, 11 + rand() * 3 + Math.sin(x * 0.025) * 1.6);
    for (let y = 12; y <= 276; y += 3) c.lineTo(622 + rand() * 11 - y * 0.019, y);
    for (let x = 620; x >= 12; x -= 4) c.lineTo(x, 275 + rand() * 3 - Math.sin(x * 0.035) * 2);
    for (let y = 276; y >= 12; y -= 3) c.lineTo(8 + rand() * 9 + y * 0.009, y);
    c.closePath();
    c.clip();
    const paper = c.createLinearGradient(0, 8, 0, 280);
    paper.addColorStop(0, "#ac844c");
    paper.addColorStop(0.04, "#e0c993");
    paper.addColorStop(0.5, "#ede2c6");
    paper.addColorStop(0.94, "#dfceaa");
    paper.addColorStop(1, "#bd9e6d");
    c.fillStyle = paper;
    c.fillRect(0, 0, 640, 288);
    for (let i = 0; i < 22000; i++) {
      c.fillStyle = i % 3 ? "#875e3517" : "#fff3d460";
      c.fillRect(rand() * 640, rand() * 288, 0.5 + rand() * 3, 0.4 + rand() * 1.7);
    }
    // Marker strokes in a tall S and irregular small caps.
    c.lineCap = "round";
    c.lineJoin = "round";
    c.translate(-3, 5);
    c.rotate(-0.021);
    const strokes = [
      "M164 81 C169 42 100 52 78 82 C45 129 170 138 165 186 C160 222 85 239 65 212",
      "M206 111 Q202 159 210 201",
      "M253 204 Q247 156 249 108 Q315 101 311 125 Q310 145 256 148 L326 199",
      "M357 108 Q354 151 360 202",
      "M399 111 C393 161 394 210 434 201 C474 196 463 121 469 103",
      "M569 118 C549 93 505 115 507 132 C510 152 571 152 569 175 C568 193 530 208 501 195",
    ];
    for (const d of strokes) {
      const line = new Path2D(d);
      c.strokeStyle = "#322017c0";
      c.lineWidth = 12 + rand() * 2;
      c.stroke(line);
      c.lineWidth = 7 + rand() * 2;
      c.strokeStyle = "#201715ec";
      c.stroke(line);
    }
  });

  const opticMap = paint(512, 512, (c) => {
    const glow = c.createRadialGradient(232, 218, 3, 256, 256, 256);
    glow.addColorStop(0, "#fffde1");
    glow.addColorStop(0.18, "#ffdf95");
    glow.addColorStop(0.36, "#e19542");
    glow.addColorStop(0.75, "#964219");
    glow.addColorStop(0.95, "#4d2010");
    glow.addColorStop(1, "#270f0a");
    c.fillStyle = glow;
    c.fillRect(0, 0, 512, 512);
    for (let r = 24; r <= 250; r += 14) {
      for (const [delta, color, width] of [
        [0, "#3d110f99", 3],
        [2, "#ffd29199", 2],
        [6, "#fff1c63a", 3],
      ] as const) {
        c.beginPath();
        c.arc(256, 256, r + delta, 0, tau);
        c.strokeStyle = color;
        c.lineWidth = width;
        c.stroke();
      }
    }
  });

  function material(
    color: number,
    metalness: number,
    roughness: number,
    options?: MeshStandardMaterialParameters,
  ) {
    return new T.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity: 0.65, ...options });
  }
  const enamel = material(0xffffff, 0.39, 0.255, { map: enamelMap });
  const blue = material(0x113779, 0.56, 0.27);
  const seal = material(0x12171e, 0.15, 0.65);
  const black = material(0x1a232e, 0.54, 0.39);
  const nickel = material(0xa5a39d, 0.87, 0.31);
  const silver = material(0xe4e1d7, 0.93, 0.17);
  const brass = material(0xbb8841, 0.88, 0.273);
  const grille = material(0xffffff, 0.82, 0.5, { map: grilleMap, metalnessMap: grilleMap });
  const tape = material(0xe5e0d7, 0.01, 0.9, { map: tapeMap, alphaTest: 0.5 });
  const optic = material(0x703419, 0.55, 0.31, {
    map: opticMap,
    emissive: 0xffe6bc,
    emissiveIntensity: 1.55,
    emissiveMap: opticMap,
  });

  type Finish = MeshStandardMaterial;
  const pieces = new Map<Finish, BufferGeometry[]>();
  function add(m: Finish, geo: BufferGeometry) {
    const batch = pieces.get(m) ?? [];
    batch.push(geo);
    pieces.set(m, batch);
    return geo;
  }
  function turn(m: Finish, section: [number, number][], sides = 64) {
    const profile = section.map(([r, z]) => new T.Vector2(r, z));
    return add(m, new T.LatheGeometry(profile, sides).rotateX(pi / 2));
  }
  function collar(m: Finish, r: number, z: number, width: number, bevel = 0.016) {
    const a = z - width / 2,
      b = z + width / 2;
    const k = Math.min(bevel, width * 0.32);
    turn(m, [
      [r - 0.08, a],
      [r - k, a],
      [r, a + k],
      [r, b - k],
      [r - k, b],
      [r - 0.08, b],
    ]);
  }
  function pin(m: Finish, r: number, length: number, sides = 20) {
    return add(m, new T.CylinderGeometry(r, r, length, sides).rotateX(pi / 2));
  }
  function block(m: Finish, w: number, h: number, d: number) {
    return add(m, new T.BoxGeometry(w, h, d));
  }

  // Drawn enamel cap with a rolled shoulder, gasket and a folded metal seam.
  turn(enamel, [
    [0.38, -1.47],
    [0.7, -1.47],
    [0.79, -1.46],
    [0.86, -1.431],
    [0.92, -1.381],
    [0.961, -1.31],
    [0.973, -1.23],
    [0.973, 0.038],
    [0.969, 0.061],
    [0.946, 0.078],
    [0.85, 0.078],
  ]);
  collar(blue, 0.98, -1.235, 0.048);
  collar(silver, 0.977, -1.197, 0.012);
  collar(black, 0.955, 0.115, 0.126);
  collar(silver, 0.98, 0.061, 0.027);
  collar(blue, 0.979, 0.015, 0.059);
  collar(nickel, 1, 0.218, 0.14);
  collar(silver, 1.005, 0.27, 0.019);
  turn(grille, [
    [0.976, 0.28],
    [0.976, 1.0],
  ]);
  collar(nickel, 1.002, 1.064, 0.16);
  collar(silver, 1.009, 1.013, 0.018);
  collar(black, 0.99, 1.16, 0.061);
  collar(blue, 1.041, 1.244, 0.146, 0.028);
  collar(silver, 1.044, 1.306, 0.022);
  turn(black, [
    [1.016, 1.309],
    [1.025, 1.336],
    [1.025, 1.427],
    [1, 1.469],
    [0.97, 1.481],
    [0.817, 1.481],
    [0.797, 1.452],
    [0.797, 1.375],
  ]);
  collar(brass, 0.894, 1.48, 0.022);
  collar(black, 0.86, 1.489, 0.029);
  collar(silver, 0.81, 1.47, 0.012);

  // The lens steps are real facets. Planar UVs keep the filament concentric.
  const profile: [number, number][] = [[0.81, 1.416]];
  for (let i = 16; i >= 0; i--) {
    const r = ((24 + 14 * i) * 0.8) / 256;
    const h = 1.44 + 0.122 * (1 - (r * r) / 0.64);
    profile.push([r + 0.002, h - 0.018], [r, h]);
  }
  profile.push([0.05, 1.57], [0, 1.574]);
  const lens = turn(optic, profile, 80);
  const pos = lens.getAttribute("position"),
    uv = lens.getAttribute("uv");
  for (let i = 0; i < pos.count; i++) uv.setXY(i, 0.5 + pos.getX(i) / 1.6, 0.5 + pos.getY(i) / 1.6);

  // Louvered cutouts along both sides of the crown.
  for (const side of [-1, 1]) {
    const tilt = side * 0.56;
    for (let i = 0; i < 8; i++) {
      const z = -0.988 + 0.108 * i;
      block(black, 0.256, 0.015, 0.05)
        .rotateZ(tilt)
        .translate(-0.973 * Math.sin(tilt), 0.973 * Math.cos(tilt), z);
      block(blue, 0.26, 0.024, 0.021)
        .rotateX(-0.45)
        .rotateZ(tilt)
        .translate(-0.977 * Math.sin(tilt), 0.977 * Math.cos(tilt), z + 0.023);
    }
    const a = side * 2.08;
    for (const z of [-1.125, -0.063]) {
      pin(nickel, 0.038, 0.023, 12)
        .rotateX(-pi / 2)
        .rotateZ(a)
        .translate(-0.976 * Math.sin(a), 0.976 * Math.cos(a), z);
    }
  }

  // Masking tape follows the barrel without relying on coplanar decals.
  const label = add(tape, new T.PlaneGeometry(1.23, 0.568, 4, 12));
  const lp = label.getAttribute("position");
  for (let i = 0; i < lp.count; i++) {
    const u = lp.getX(i),
      v = lp.getY(i);
    const angle = 0.13 + v / 0.98 + 0.03 * u;
    lp.setXYZ(i, 0.982 * Math.cos(angle), 0.982 * Math.sin(angle), -0.615 - u * 0.945 + 0.03 * v);
  }
  label.computeVertexNormals();

  // Barn-door clips and captive screws around the bezel.
  for (let i = 0; i < 4; i++) {
    const angle = (i * pi) / 2 + pi * 0.21;
    const cos = Math.cos(angle),
      sin = Math.sin(angle);
    block(black, 0.15, 0.275, 0.25)
      .rotateZ(angle)
      .translate(cos * 1.022, sin * 1.022, 1.367);
    block(blue, 0.16, 0.286, 0.054)
      .rotateZ(angle)
      .translate(cos * 1.002, sin * 1.002, 1.53);
    pin(brass, 0.046, 0.026, 6).translate(cos * 0.986, sin * 0.986, 1.567);
    pin(nickel, 0.051, 0.301, 12)
      .rotateX(pi / 2)
      .rotateZ(angle)
      .translate(cos * 1.075, sin * 1.075, 1.407);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * pi) / 4 + 0.21;
    const x = Math.cos(a) * 0.938,
      y = Math.sin(a) * 0.938;
    pin(nickel, 0.031, 0.023, 12).translate(x, y, 1.484);
    block(seal, 0.048, 0.009, 0.006)
      .rotateZ(a + 0.67)
      .translate(x, y, 1.497);
    pin(nickel, 0.036, 0.034, 12).translate(x * 0.71, y * 0.71, -1.479);
  }

  // Rear control plate and focusing knob.
  pin(black, 0.61, 0.076, 48).translate(0, 0, -1.479);
  collar(nickel, 0.57, -1.524, 0.027);
  pin(seal, 0.49, 0.032, 48).translate(0, 0, -1.519);
  pin(brass, 0.23, 0.085, 36).translate(0, 0, -1.57);
  pin(black, 0.187, 0.178, 32).translate(0, 0, -1.68);
  pin(brass, 0.116, 0.017, 24).translate(0, 0, -1.77);
  for (let i = 0; i < 24; i++) {
    const a = (tau * i) / 24;
    const x = Math.cos(a),
      y = Math.sin(a);
    block(black, 0.03, 0.021, 0.149)
      .rotateZ(a)
      .translate(x * 0.187, y * 0.187, -1.679);
    block(i % 3 === 0 ? brass : nickel, i % 3 === 0 ? 0.095 : 0.052, 0.012, 0.008)
      .rotateZ(a)
      .translate(x * 0.391, y * 0.391, -1.537);
  }

  // The yoke pivots on the collar so the full strip of tape remains visible.
  const yoke = new T.Shape();
  yoke.moveTo(-1.18, -0.07);
  yoke.lineTo(-1.18, 1.235);
  yoke.quadraticCurveTo(-1.18, 1.49, -0.925, 1.49);
  yoke.lineTo(0.925, 1.49);
  yoke.quadraticCurveTo(1.18, 1.49, 1.18, 1.235);
  yoke.lineTo(1.18, -0.07);
  yoke.lineTo(1.112, -0.07);
  yoke.lineTo(1.112, 1.235);
  yoke.quadraticCurveTo(1.112, 1.42, 0.925, 1.42);
  yoke.lineTo(-0.925, 1.42);
  yoke.quadraticCurveTo(-1.112, 1.42, -1.112, 1.235);
  yoke.lineTo(-1.112, -0.07);
  yoke.closePath();
  const arch = new T.ExtrudeGeometry(yoke, {
    depth: 0.206,
    bevelThickness: 0.009,
    bevelSize: 0.009,
    bevelSegments: 2,
    curveSegments: 8,
  });
  add(blue, mergeVertices(arch).translate(0, 0, 0.184));
  arch.dispose();
  for (const s of [-1, 1]) {
    const pivot = 0.287;
    block(black, 0.009, 1.07, 0.102).translate(s * 1.19, 0.695, pivot);
    block(nickel, 0.01, 0.79, 0.012).translate(s * 1.196, 0.695, pivot);
    pin(nickel, 0.032, 0.016)
      .rotateY(pi / 2)
      .translate(s * 1.196, 0.32, pivot);
    for (const [m, x, r, len] of [
      [black, 1.024, 0.193, 0.126],
      [brass, 1.098, 0.131, 0.047],
      [blue, 1.158, 0.173, 0.086],
      [nickel, 1.222, 0.131, 0.06],
      [black, 1.309, 0.145, 0.132],
      [brass, 1.382, 0.078, 0.025],
    ] as const)
      pin(m, r, len)
        .rotateY(pi / 2)
        .translate(s * x, 0, pivot);
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12;
      block(black, 0.123, 0.032, 0.029)
        .rotateX(a)
        .translate(s * 1.315, 0.145 * Math.cos(a), pivot + 0.145 * Math.sin(a));
    }
    block(seal, 0.008, 0.02, 0.104)
      .rotateX(s * 0.65)
      .translate(s * 1.396, 0, pivot);
    pin(brass, 0.058, 0.081, 6)
      .rotateY(pi / 2)
      .translate(s * 1.175, 1.229, pivot);
  }
  pin(seal, 0.153, 1.42, 32)
    .rotateY(pi / 2)
    .translate(0, 1.46, 0.287);
  for (const s of [-1, 1]) {
    pin(black, 0.151, 0.093, 32)
      .rotateY(pi / 2)
      .translate(s * 0.71, 1.46, 0.287);
    pin(brass, 0.159, 0.035, 32)
      .rotateY(pi / 2)
      .translate(s * 0.69, 1.46, 0.287);
  }
  for (let i = -8; i <= 8; i++)
    pin(black, 0.158, 0.024)
      .rotateY(pi / 2)
      .translate(i * 0.073, 1.46, 0.287);

  // A single draw per finish, no scene graph traversal per rivet on rotation.
  for (const [finish, parts] of pieces) {
    const geometry = parts.length === 1 ? parts[0] : mergeGeometries(parts);
    if (!geometry) throw new Error("Incompatible lamp geometry");
    if (parts.length > 1) for (const part of parts) part.dispose();
    // Soft falloff on the underside and contact shade below the yoke.
    if (finish !== optic && finish !== tape) {
      const vertex = geometry.getAttribute("position");
      const shading = new Float32Array(vertex.count * 3);
      for (let i = 0; i < vertex.count; i++) {
        const y = vertex.getY(i),
          z = vertex.getZ(i);
        const shade = 0.18 + 0.82 * Math.min(1, Math.max(0, (y + 1.12) / 1.64));
        const ao = finish === grille || finish === enamel ? 1 - 0.45 * Math.exp(-14 * (z - 0.324) ** 2) : 1;
        shading.fill(shade * ao, i * 3, i * 3 + 3);
      }
      finish.vertexColors = true;
      geometry.setAttribute("color", new T.BufferAttribute(shading, 3));
    }
    root.add(new T.Mesh(geometry, finish));
  }
  return root;
}
