import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// A fictional hand-built 35 mm camera based on the two unequal magazines,
// clipped corners and ruby telltale of the MOVIE mark. Local optical axis +Z.
export function makeCamera() {
  const tau = 2 * Math.PI;
  const root = new THREE.Group();
  const part = (x: number, y: number, z: number, yaw = 0) => {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = yaw;
    root.add(group);
    return group;
  };
  const metal = (color: number, metalness = 0.8, roughness = 0.32) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const enamel = metal(0x20252d, 0.72, 0.32);
  const blued = metal(0x101419, 0.53, 0.42);
  const onyx = metal(0x05080c, 0.18, 0.67);
  const platinum = metal(0x90949a, 0.92, 0.38);
  const titanium = metal(0x424953, 0.85, 0.41);
  const champagne = metal(0xe3d3b3, 0.85, 0.31);
  const nickel = metal(0xcbd1d7, 0.93, 0.29);
  const leather = metal(0x24282d, 0.35, 0.61);
  const ruby = metal(0x840919, 0.32, 0.17);
  ruby.emissive.setHex(0x830a24);

  // Deterministic tooling marks. Decals and markings use only local canvas.
  let seed = 1935;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  function paint(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("No 2D context for camera finish");
    draw(ctx);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }
  const grain = paint(256, 256, (ctx) => {
    const pixels = ctx.createImageData(256, 256);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const pit = 255 - 125 * random() ** 2;
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = pit;
      pixels.data[i + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
  });
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.colorSpace = THREE.NoColorSpace;
  leather.map = leather.bumpMap = grain;
  leather.bumpScale = 0.009;
  platinum.roughnessMap = grain;
  // A low-sheen coating on top of the case avoids a mirror-bright plane
  // directly under the two reels. Reuse the leather grain as microtexture.
  const graphite = metal(0x171b21, 0.69, 0.59);
  graphite.roughnessMap = grain;
  graphite.bumpMap = grain;
  graphite.bumpScale = 0.003;

  // One merged draw per material on each rigid part. No buffer allocations
  // or geometry changes occur when the focus ring or magazines move.
  type Batch = Map<THREE.Material, THREE.BufferGeometry[]>;
  const batch: Batch = new Map();
  function add(m: THREE.Material, g: THREE.BufferGeometry) {
    const list = batch.get(m) ?? [];
    list.push(g);
    batch.set(m, list);
    return g;
  }
  function finish(group: THREE.Group) {
    for (const [m, parts] of batch) {
      // Retain the indices of all turned parts. Extrusions and rounded
      // boxes arrive as triangle lists and only need sequential indices.
      for (const g of parts) {
        if (g.index) continue;
        const index = new Uint16Array(g.getAttribute("position").count);
        for (let i = 0; i < index.length; i++) index[i] = i;
        g.setIndex(new THREE.BufferAttribute(index, 1));
      }
      const geometry = mergeGeometries(parts);
      if (!geometry) throw Error("Incompatible camera part");
      group.add(new THREE.Mesh(geometry, m));
      for (const source of parts) source.dispose();
    }
    batch.clear();
  }
  function block(m: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, r = 0) {
    return add(
      m,
      (r ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d)).translate(x, y, z),
    );
  }
  function disk(m: THREE.Material, r: number, depth: number, z: number, x = 0, y = 0) {
    return add(
      m,
      new THREE.CylinderGeometry(r, r, depth, r > 0.45 ? 48 : r > 0.12 ? 28 : 12)
        .rotateX(tau / 4)
        .translate(x, y, z),
    );
  }
  function ring(m: THREE.Material, r: number, d: number, z: number, x = 0, y = 0) {
    return add(
      m,
      new THREE.TorusGeometry(r, d, d > 0.019 ? 6 : 4, r > 0.45 ? 56 : r > 0.12 ? 28 : 14).translate(x, y, z),
    );
  }
  function profile(m: THREE.Material, points: number[][], segments = 64) {
    return add(
      m,
      new THREE.LatheGeometry(
        points.map(([r, z]) => new THREE.Vector2(r, z)),
        segments,
      ).rotateX(tau / 4),
    );
  }
  function panel(
    m: THREE.Material,
    w: number,
    h: number,
    cut: number,
    depth: number,
    z: number,
    x = 0,
    y = 0,
    bevel = 0.014,
  ) {
    const a = w / 2,
      b = h / 2;
    const shape = new THREE.Shape();
    shape.moveTo(-a + cut, b);
    shape.lineTo(a - cut, b);
    shape.lineTo(a, b - cut);
    shape.lineTo(a, -b + cut);
    shape.lineTo(a - cut, -b);
    shape.lineTo(-a + cut, -b);
    shape.lineTo(-a, -b + cut);
    shape.lineTo(-a, b - cut);
    shape.closePath();
    return add(
      m,
      new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelSize: bevel,
        bevelThickness: bevel,
        bevelSegments: 2,
      }).translate(x, y, z - depth / 2),
    );
  }
  function stud(x: number, y: number, z: number, r = 0.042) {
    disk(onyx, r * 1.17, 0.012, z, x, y);
    disk(platinum, r, 0.024, z + 0.009, x, y);
    block(blued, 0, 0, 0, 1.35 * r, 0.24 * r, 0.008)
      .rotateZ(random() * tau)
      .translate(x, y, z + 0.021);
  }
  function flutes(
    m: THREE.Material,
    r: number,
    n: number,
    w: number,
    h: number,
    depth: number,
    z: number,
    x = 0,
    y = 0,
  ) {
    for (let i = 0; i < n; i++)
      block(m, 0, r, 0, w, h, depth)
        .rotateZ((tau * i) / n)
        .translate(x, y, z);
  }

  // The side casting doubles as a dark ground for the engraved nameplate.

  panel(graphite, 3.36, 1.98, 0.22, 1.64, 0, 0, 0, 0.065);
  for (const sign of [-1, 1]) {
    panel(titanium, 3.39, 2.01, 0.22, 0.059, sign * 0.865);
    panel(platinum, 3.372, 1.993, 0.22, 0.039, sign * 0.895);
    panel(enamel, 3.31, 1.93, 0.208, 0.072, sign * 0.933);
    panel(titanium, 3.13, 1.75, 0.189, 0.023, sign * 0.973);
    panel(leather, 3.088, 1.708, 0.18, 0.029, sign * 0.989, 0, 0, 0.006);
  }
  for (const x of [-1.51, 1.51]) for (const y of [-0.708, 0.708]) stud(x, y, 1.008, 0.05);
  for (const x of [-1.22, 1.22]) for (const y of [-0.913, 0.913]) stud(x, y, 0.984, 0.033);
  for (const x of [-1.674, 1.674]) {
    for (const y of [-0.51, 0.51]) {
      block(blued, x, y, 0.955, 0.11, 0.39, 0.095, 0.028);
      block(platinum, x, y, 1, 0.081, 0.29, 0.052, 0.023);
    }
  }
  // Body badge. The film gate and stars of a little sunrise are cut into
  // the plate, with lettering under a shallow double fillet.
  const badge = metal(0xffffff, 0.49, 0.43);
  badge.map = paint(768, 320, (ctx) => {
    ctx.fillStyle = "#0f1215";
    ctx.fillRect(0, 0, 768, 320);
    ctx.strokeStyle = ctx.fillStyle = "#f4e3bf";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(384, 94, 34, Math.PI, 0);
    ctx.stroke();
    for (let i = 0; i < 13; i++) {
      const a = (i * Math.PI) / 12;
      const l = i % 2 ? 66 : 76;
      ctx.beginPath();
      ctx.moveTo(384 + 43 * Math.cos(a), 94 - 43 * Math.sin(a));
      ctx.lineTo(384 + l * Math.cos(a), 94 - l * Math.sin(a));
      ctx.stroke();
    }
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(384 + s * (82 + i * 13), 72 + i * 11, s * (145 + i * 9), 2.6);
      }
    ctx.textAlign = "center";
    ctx.font = "bold 154px Georgia, serif";
    "MOVIE".split("").forEach((letter, i) => ctx.fillText(letter, 116 + i * 134, 236));
    ctx.font = "bold 30px Georgia, serif";
    ctx.fillText("3 5   •   M M", 384, 292);
    for (const s of [-1, 1]) ctx.fillRect(384 + s * 112, 280, s * 166, 3);
  });
  panel(titanium, 1.68, 0.765, 0.092, 0.057, 1.044, 0.045, 0.099);
  panel(champagne, 1.633, 0.72, 0.069, 0.03, 1.082, 0.045, 0.099);
  panel(blued, 1.569, 0.664, 0.064, 0.021, 1.104, 0.045, 0.099, 0.009);
  add(badge, new THREE.PlaneGeometry(1.47, 0.608).translate(0.045, 0.099, 1.126));
  for (const x of [-0.679, 0.772]) for (const y of [-0.178, 0.378]) stud(x, y, 1.122, 0.023);

  // Pilot lamp, shutter dial, hinged louvres and a spring-loaded latch.
  for (let i = 0; i < 6; i++) {
    const y = -0.45 + 0.128 * i;
    block(onyx, 1.196, y, 1.023, 0.391, 0.089, 0.048, 0.023);
    block(enamel, 1.196, y + 0.026, 1.056, 0.402, 0.067, 0.068, 0.018);
    block(nickel, 1.196, y + 0.045, 1.086, 0.375, 0.009, 0.012);
  }
  disk(titanium, 0.212, 0.077, 1.034, -1.167, 0.36);
  disk(platinum, 0.183, 0.09, 1.079, -1.167, 0.36);
  ring(onyx, 0.128, 0.03, 1.123, -1.167, 0.36);
  add(ruby, new THREE.SphereGeometry(0.111, 20, 12).scale(1, 1, 0.56).translate(-1.167, 0.36, 1.124));
  disk(champagne, 0.018, 0.006, 1.183, -1.192, 0.386);
  disk(onyx, 0.309, 0.074, 1.047, -1.155, -0.295);
  disk(titanium, 0.289, 0.05, 1.094, -1.155, -0.295);
  ring(platinum, 0.289, 0.012, 1.123, -1.155, -0.295);
  for (let i = -9; i <= 9; i++) {
    block(champagne, 0, 0.253, 0, 0.014, i % 3 ? 0.031 : 0.053, 0.01)
      .rotateZ(0.222 * i)
      .translate(-1.155, -0.295, 1.122);
  }
  disk(blued, 0.202, 0.192, 1.2, -1.155, -0.295);
  flutes(nickel, 0.2, 28, 0.018, 0.022, 0.111, 1.214, -1.155, -0.295);
  disk(platinum, 0.173, 0.018, 1.304, -1.155, -0.295);
  disk(enamel, 0.145, 0.019, 1.315, -1.155, -0.295);
  block(champagne, 0.06, 0, 0, 0.136, 0.024, 0.012).rotateZ(1.98).translate(-1.155, -0.295, 1.33);
  for (const x of [-0.62, 0.699]) {
    block(onyx, x, -0.56, 1.046, 0.241, 0.226, 0.08, 0.031);
    block(platinum, x, -0.56, 1.088, 0.192, 0.189, 0.064, 0.025);
    stud(x, -0.56, 1.128, 0.045);
  }
  block(enamel, 0.036, -0.56, 1.097, 1.238, 0.131, 0.098, 0.035);
  block(titanium, 0.036, -0.545, 1.145, 1.073, 0.024, 0.009);
  // The left side is visible while dragging past the lens. A folded
  // crank and variable shutter dial occupy the service door.
  function backScrew(x: number, y: number, z: number) {
    disk(platinum, 0.043, 0.023, z, x, y);
    block(blued, 0, 0, 0, 0.052, 0.011, 0.008)
      .rotateZ(random() * tau)
      .translate(x, y, z - 0.012);
  }
  for (const x of [-1.47, 1.47]) for (const y of [-0.68, 0.68]) backScrew(x, y, -1.013);
  for (const x of [-1.56, 1.56])
    for (const y of [-0.441, 0.441]) {
      block(blued, x, y, -1, 0.123, 0.27, 0.078, 0.018);
      block(platinum, x, y, -1.046, 0.071, 0.216, 0.052, 0.019);
    }
  disk(titanium, 0.65, 0.062, -1.022, -0.535, 0);
  disk(enamel, 0.603, 0.072, -1.067, -0.535, 0);
  ring(platinum, 0.577, 0.018, -1.112, -0.535, 0);
  for (let i = 0; i < 48; i++) {
    block(i % 4 ? nickel : champagne, 0, 0.485, 0, 0.014, i % 4 ? 0.061 : 0.107, 0.011)
      .rotateZ((i * tau) / 48)
      .translate(-0.535, 0, -1.109);
  }
  disk(onyx, 0.385, 0.079, -1.138, -0.535, 0);
  disk(platinum, 0.31, 0.06, -1.194, -0.535, 0);
  disk(blued, 0.254, 0.024, -1.231, -0.535, 0);
  block(titanium, -0.119, -0.128, -1.252, 1.14, 0.161, 0.064, 0.027).rotateZ(-0.305);
  block(platinum, -0.119, -0.128, -1.28, 1.061, 0.132, 0.029, 0.012).rotateZ(-0.305);
  backScrew(-0.535, 0, -1.304);
  disk(onyx, 0.119, 0.078, -1.302, 0.35, -0.28);
  disk(champagne, 0.076, 0.019, -1.346, 0.35, -0.28);
  for (let i = 0; i < 8; i++) {
    const y = 0.53 - 0.154 * i;
    block(onyx, 0.969, y, -1.022, 0.649, 0.097, 0.04, 0.019);
    block(enamel, 0.969, y + 0.024, -1.055, 0.648, 0.069, 0.062, 0.015);
    block(titanium, 0.969, y + 0.047, -1.077, 0.609, 0.013, 0.024);
  }

  // Bake side-plane coordinates into the fixed chassis.
  for (const parts of batch.values()) for (const g of parts) g.rotateY(tau / 4).translate(0, 0, -0.16);

  // Low dovetail shoe, magazine saddles and the front casting.
  block(onyx, 0, -1.069, -0.112, 1.535, 0.15, 2.851, 0.053);
  block(titanium, 0, -1.15, -0.112, 1.615, 0.035, 2.921, 0.015);
  block(enamel, 0, -1.24, -0.112, 1.703, 0.156, 3.041, 0.039);
  block(onyx, 0, -1.347, -0.112, 1.761, 0.086, 3.119, 0.022);
  for (const x of [-0.646, 0.646]) block(titanium, x, -1.075, 1.312, 0.128, 0.096, 0.06, 0.02);
  panel(enamel, 1.515, 1.866, 0.148, 0.066, 1.591);
  for (const x of [-0.594, 0.594]) for (const y of [-0.723, 0.723]) stud(x, y, 1.65, 0.054);
  const spools = [
    { z: 0.926, y: 2.31, r: 1.168 },
    { z: -1.283, y: 2.129, r: 0.975 },
  ];
  for (const { z } of spools) {
    block(blued, 0, 1.087, z, 0.971, 0.133, 0.97, 0.031);
    block(titanium, 0, 1.164, z, 0.898, 0.048, 0.901, 0.016);
    block(enamel, 0, 1.294, z, 0.74, 0.238, 0.712, 0.047);
    for (const x of [-0.376, 0.376]) block(platinum, x, 1.293, z, 0.044, 0.225, 0.478, 0.02);
  }
  disk(onyx, 0.864, 0.094, 1.662);
  disk(titanium, 0.834, 0.092, 1.733);
  disk(enamel, 0.8, 0.123, 1.831);
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) * tau) / 12;
    stud(0.743 * Math.sin(a), 0.743 * Math.cos(a), 1.899, 0.033);
  }
  disk(titanium, 0.691, 0.118, 1.93);
  ring(champagne, 0.675, 0.021, 1.974);
  disk(blued, 0.638, 0.986, 2.372);
  for (let i = 0; i < 5; i++) ring(enamel, 0.638, 0.022, 2.019 + i * 0.049);
  disk(nickel, 0.645, 0.069, 2.278);
  disk(champagne, 0.645, 0.039, 2.348);
  // The viewfinder is recessed into a rubber eyecup at the back.
  panel(titanium, 1.426, 1.83, 0.133, 0.037, -1.923);
  panel(enamel, 1.37, 1.77, 0.122, 0.043, -1.971);
  for (const x of [-0.581, 0.581]) for (const y of [-0.739, 0.739]) backScrew(x, y, -2.015);
  disk(platinum, 0.39, 0.042, -2.025, -0.143, 0.329);
  disk(blued, 0.342, 0.103, -2.091, -0.143, 0.329);
  ring(platinum, 0.324, 0.015, -2.117, -0.143, 0.329);
  disk(onyx, 0.329, 0.079, -2.172, -0.143, 0.329);
  ring(enamel, 0.299, 0.043, -2.204, -0.143, 0.329);
  ring(champagne, 0.212, 0.013, -2.21, -0.143, 0.329);
  disk(nickel, 0.061, 0.01, -2.216, -0.072, 0.403);
  panel(platinum, 1.007, 0.425, 0.046, 0.039, -2.026, 0, -0.424);
  add(badge, new THREE.PlaneGeometry(0.976, 0.405).rotateY(tau / 2).translate(0, -0.424, -2.065));

  // Fixed index mark, with the engraved scale rotating beneath it.
  block(enamel, 0, 0.645, 2.3, 0.19, 0.095, 0.135, 0.019).rotateZ(-0.785);
  block(ruby, 0, 0.7, 2.328, 0.022, 0.028, 0.104).rotateZ(-0.785);
  finish(root);

  // Five recessed windows, with turned platinum rims and the concentric
  // machining marks characteristic of a cast magazine cover.
  const milled = metal(0x848991, 0.87, 0.37);
  milled.map = paint(512, 512, (ctx) => {
    const pix = ctx.createImageData(512, 512);
    for (let i = 0; i < 512 * 512; i++) {
      const x = (i % 512) - 256,
        y = Math.floor(i / 512) - 256;
      const a = Math.atan2(y, x);
      const lum =
        150 +
        Math.cos(a * 2 - 0.5) * 57 +
        13 * Math.cos(a * 6) +
        Math.cos(Math.hypot(x, y) * 1.87) * 11 +
        random() * 12;
      pix.data[4 * i] = pix.data[4 * i + 1] = pix.data[4 * i + 2] = lum;
      pix.data[4 * i + 3] = 255;
    }
    ctx.putImageData(pix, 0, 0);
  });
  milled.map.repeat.set(0.5, 0.5);
  milled.map.offset.set(0.5, 0.5);
  function magazine() {
    const drum = new THREE.Group();
    // Flat-black negative stock inside each spool.
    disk(blued, 0.942, 0.596, 0);
    for (const sign of [-1, 1]) {
      disk(titanium, 0.987, 0.049, sign * 0.282);
      disk(onyx, 0.995, 0.071, sign * 0.347);
      ring(titanium, 0.988, 0.013, sign * 0.317);
      ring(platinum, 0.989, 0.015, sign * 0.375);
      disk(enamel, 0.957, 0.043, sign * 0.395);
      ring(blued, 0.932, 0.024, sign * 0.414);
      disk(blued, 0.808, 0.023, sign * 0.424);
      ring(titanium, 0.88, 0.014, sign * 0.422);
      disk(platinum, 0.332, 0.017, sign * 0.438);
    }
    // Rear flanges use a lighter, closed five-window relief.
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * tau;
      const x = Math.sin(a) * 0.577,
        y = Math.cos(a) * 0.577;
      disk(onyx, 0.202, 0.046, -0.459, x, y);
      ring(platinum, 0.199, 0.013, -0.491, x, y);
    }
    ring(platinum, 0.866, 0.012, -0.453);
    disk(enamel, 0.253, 0.057, -0.466);
    disk(champagne, 0.128, 0.031, -0.512);
    disk(onyx, 0.091, 0.026, -0.538);
    for (let i = -1; i <= 1; i++) ring(enamel, 0.941, 0.012, 0.082 * i);
    // Cut through the face for a physical recess and parallax at oblique angles.
    const plate = new THREE.Shape();
    plate.absarc(0, 0, 0.953, 0, tau, false);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * tau;
      const x = Math.sin(a) * 0.577,
        y = Math.cos(a) * 0.577;
      const hole = new THREE.Path();
      hole.absarc(x, y, 0.213, 0, tau, true);
      plate.holes.push(hole);
      ring(platinum, 0.225, 0.012, 0.545, x, y);
      ring(titanium, 0.209, 0.014, 0.457, x, y);
      ring(enamel, 0.208, 0.011, 0.497, x, y);
      stud(0.838 * Math.sin(a + tau / 10), 0.838 * Math.cos(a + tau / 10), 0.548, 0.028);
    }
    add(
      milled,
      new THREE.ExtrudeGeometry(plate, {
        depth: 0.087,
        curveSegments: 18,
        bevelSegments: 2,
        bevelSize: 0.012,
        bevelThickness: 0.012,
      }).translate(0, 0, 0.444),
    );
    ring(platinum, 0.959, 0.019, 0.517);
    ring(titanium, 0.929, 0.012, 0.547);
    ring(champagne, 0.899, 0.007, 0.548);
    ring(titanium, 0.852, 0.006, 0.548);
    ring(titanium, 0.299, 0.013, 0.545);
    disk(enamel, 0.262, 0.064, 0.566);
    ring(champagne, 0.234, 0.016, 0.593);
    disk(onyx, 0.196, 0.073, 0.619);
    disk(platinum, 0.16, 0.077, 0.661);
    flutes(titanium, 0.16, 24, 0.023, 0.014, 0.054, 0.662);
    disk(blued, 0.119, 0.024, 0.709);
    disk(champagne, 0.068, 0.015, 0.73);
    block(blued, 0, 0, 0.741, 0.091, 0.022, 0.01).rotateZ(0.65);
    block(champagne, 0, 0.866, 0.553, 0.025, 0.073, 0.012);
    finish(drum);
    return drum;
  }
  // The covers have different diameters and independent bearings but
  // share all of their geometry and materials.
  const large = magazine();
  const drums = spools.map(({ y, z, r }, index) => {
    const shaft = part(0, y, z, tau / 4);
    const drum = index ? large.clone() : large;
    shaft.add(drum);
    drum.scale.set(r, r, 1);
    return drum;
  });

  // Barrel scale, helical grip and flared, stepped matte box. The focus
  // sleeve turns about +Z while the front element translates without rolling.
  const scale = metal(0xffffff, 0.38, 0.42);
  scale.map = paint(2048, 128, (ctx) => {
    ctx.fillStyle = "#101619";
    ctx.fillRect(0, 0, 2048, 128);

    ctx.fillStyle = "#e2e8ea";
    ctx.textAlign = "center";
    ctx.font = "bold 54px Arial, sans-serif";
    for (let i = 0; i < 96; i++) {
      const x = (i * 2048) / 96;
      const h = i % 8 === 0 ? 55 : i % 4 === 0 ? 37 : 21;
      ctx.fillRect(x - 2, 128 - h, 4, h);
      if (i % 8 === 0) {
        const label = ["∞", "50", "25", "12", "8", "6", "4", "3", "2", "1.5", "1", ".8"][i / 8];
        ctx.fillText(label, x, 59);
        if (i === 0) ctx.fillText(label, 2048, 59);
      }
    }
  });
  const wheel = part(0, 0, 2.636);
  disk(enamel, 0.706, 0.508, 0);
  ring(titanium, 0.703, 0.023, -0.235);
  ring(blued, 0.702, 0.018, -0.033);
  add(
    scale,
    new THREE.CylinderGeometry(0.708, 0.708, 0.15, 96, 1, true).rotateX(tau / 4).translate(0, 0, -0.139),
  );
  disk(titanium, 0.734, 0.25, 0.102);
  disk(blued, 0.736, 0.226, 0.103);
  flutes(enamel, 0.741, 96, 0.027, 0.049, 0.223, 0.103);
  ring(titanium, 0.735, 0.019, 0.223);
  ring(champagne, 0.715, 0.017, 0.26);
  finish(wheel);

  const lens = part(0, 0, 3.535);
  disk(onyx, 0.65, 0.607, -0.562);
  disk(titanium, 0.681, 0.046, -0.497);
  profile(enamel, [
    [0.648, -0.484],
    [0.694, -0.455],
    [0.868, -0.199],
    [0.87, -0.104],
    [0.729, -0.103],
    [0.6, -0.434],
  ]);
  for (let i = 0; i < 4; i++) ring(blued, 0.726 + 0.0318 * i, 0.013, -0.407 + i * 0.047);
  ring(titanium, 0.856, 0.023, -0.224);
  ring(titanium, 0.881, 0.034, -0.173);
  disk(blued, 0.906, 0.094, -0.107);
  flutes(enamel, 0.907, 120, 0.024, 0.021, 0.107, -0.09);
  ring(titanium, 0.893, 0.018, -0.026);
  ring(platinum, 0.88, 0.032, 0.003);
  disk(enamel, 0.849, 0.09, -0.091);
  ring(titanium, 0.831, 0.012, 0.031);
  disk(onyx, 0.796, 0.045, -0.06);
  for (let i = 0; i < 4; i++) ring(blued, 0.623 + i * 0.017, 0.009, 0.03);
  ring(platinum, 0.626, 0.008, 0.036);
  profile(blued, [
    [0.824, 0.019],
    [0.62, 0.019],
    [0.62, -0.049],
  ]);
  const letters = metal(0xffffff, 0.27, 0.56);
  letters.map = paint(1024, 1024, (ctx) => {
    ctx.fillStyle = "#101619";
    ctx.fillRect(0, 0, 1024, 1024);
    ctx.translate(512, 512);
    ctx.font = "bold 37px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#e2e7ec";
    function arc(value: string, centre: number, spacing: number) {
      Array.from(value).forEach((letter, i) => {
        ctx.save();
        ctx.rotate(centre + spacing * (i - 0.5 * (value.length - 1)));
        ctx.fillText(letter, 0, -454);
        ctx.restore();
      });
    }
    arc("M O V I E", 0, 0.071);
    arc("1 : 1.8", tau / 4, 0.061);
    arc("C I N E  •  3 5", tau / 2, 0.063);
    arc("50 mm", (3 * tau) / 4, 0.067);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(tau / 4);
      ctx.beginPath();
      ctx.arc(321, 321, 7, 0, tau);
      ctx.fill();
    }
  });
  add(letters, new THREE.RingGeometry(0.69, 0.814, 96).translate(0, 0, 0.035));
  // Original optical illustration. Deep blue coatings and two softbox glints
  // hold the shape of the front glass even in a dim studio environment.
  const glass = new THREE.MeshStandardMaterial({
    color: 0x0b1626,
    metalness: 0.99,
    roughness: 0.16,
    envMapIntensity: 0.25,
    emissive: 0xffffff,
    toneMapped: false,
  });
  glass.emissiveMap = paint(512, 512, (ctx) => {
    const ground = ctx.createRadialGradient(252, 287, 8, 256, 256, 255);
    for (const [at, color] of [
      [0, "#030912"],
      [0.23, "#05101d"],
      [0.31, "#1b3842"],
      [0.335, "#0a1a2e"],
      [0.4, "#071522"],
      [0.54, "#123449"],
      [0.55, "#1a4b70"],
      [0.58, "#0b182c"],
      [0.76, "#123050"],
      [0.895, "#244895"],
      [0.92, "#172642"],
      [0.965, "#2a6ca0"],
      [1, "#091217"],
    ] as const)
      ground.addColorStop(at, color);
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, 512, 512);
    ctx.globalCompositeOperation = "screen";
    function glow(x: number, y: number, r: number, color: string, strength: number) {
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, "#000");
      ctx.globalAlpha = strength;
      ctx.fillStyle = gradient;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    glow(143, 89, 143, "#67ccff", 0.85);
    glow(385, 399, 123, "#5453bd", 0.7);
    glow(309, 328, 47, "#3d92bf", 0.32);
    glow(185, 201, 87, "#1587ce", 0.32);
    ctx.save();
    ctx.translate(256, 256);
    ctx.rotate(-0.64);
    ctx.fillStyle = "#c8f3ff";
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.ellipse(0, -187, 89, 22, 0, 0, tau);
    ctx.fill();
    ctx.fillStyle = "#a7bfff";
    ctx.globalAlpha = 0.74;
    ctx.beginPath();
    ctx.ellipse(-22, 214, 77, 13, -0.04, 0, tau);
    ctx.fill();
    ctx.restore();
    for (const [x, y, r] of [
      [137, 102, 17],
      [164, 87, 9],
      [192, 182, 12],
      [220, 203, 5],
      [369, 398, 8],
    ]) {
      glow(x, y, r * 1.9, "#dff9ff", 0.91);
      ctx.fillStyle = "#f1ffff";
      ctx.beginPath();
      ctx.arc(x, y, r * 0.54, 0, tau);
      ctx.fill();
    }
  });
  // Leave the tangent plane free for the host scene's reflected image.
  const optic = new THREE.SphereGeometry(1, 64, 14, 0, tau, 0, 0.415).rotateX(tau / 4);
  const position = optic.getAttribute("position"),
    uv = optic.getAttribute("uv");
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) / Math.sin(0.415),
      y = position.getY(i) / Math.sin(0.415);
    uv.setXY(i, 0.5 + 0.5 * x, 0.5 + 0.5 * y);
    position.setXYZ(i, 0.627 * x, 0.627 * y, -0.03 * (x * x + y * y));
  }
  add(glass, optic);
  finish(lens);

  const focus = (t: number) => {
    const travel = THREE.MathUtils.clamp(t, 0, 1);
    wheel.rotation.z = -0.1 + 1.48 * travel;
    lens.position.z = 3.535 + 0.167 * travel;
    drums[0].rotation.z = 0.025 + 2.35 * travel;
    drums[1].rotation.z = 0.47 + 3.01 * travel;
  };
  focus(0);
  return { root, lens, focus };
}
