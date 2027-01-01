import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// A two-sided optical instrument. Its glass looks back at a miniature
// auditorium built below. Nothing is sampled from the reader's device.
export function mountMirror(canvas: HTMLCanvasElement, onLost: () => void) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  const camera = new T.PerspectiveCamera(26, 1, 0.1, 50);
  camera.position.z = 10.1;
  const scene = new T.Scene();
  const pmrem = new T.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const studio = pmrem.fromScene(room, 0.045, 0.1, 100, { size: 64 });
  pmrem.dispose();
  room.dispose();
  scene.environment = studio.texture;
  scene.environmentIntensity = 0.71;
  function light(color: number, power: number, x: number, y: number, z: number) {
    const l = new T.DirectionalLight(color, power);
    l.position.set(x, y, z);
    scene.add(l);
  }
  light(0xffefd7, 2.4, -5, 6, 3);
  light(0x9bceff, 2.2, 4, 0, 2);
  light(0xffb661, 5.1, 2, 4, -3);
  light(0x86b9ed, 1.9, -4, 2, -3);
  const stage = new T.Group();
  scene.add(stage);
  const tau = Math.PI * 2;
  const { smootherstep, lerp } = T.MathUtils;
  const textures = new Set<T.Texture>();
  function paint(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
    const layer = document.createElement("canvas");
    layer.width = w;
    layer.height = h;
    const c = layer.getContext("2d");
    if (!c) throw Error("Cannot paint the engraved surface");
    draw(c);
    const map = new T.CanvasTexture(layer);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    textures.add(map);
    return map;
  }
  let seed = 138;
  const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const finish = (color: number, metalness = 0.82, roughness = 0.3) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const gold = finish(0xe4b765, 0.84, 0.26);
  const brass = finish(0xaf6b30, 0.82, 0.36);
  const bronze = finish(0x794229, 0.8, 0.41);
  const black = finish(0x192028, 0.64, 0.34);
  const enamel = finish(0x123644, 0.45, 0.25);
  const silver = finish(0xc0ccd0);
  const grit = paint(192, 192, (c) => {
    const f = c.createImageData(192, 192);
    for (let i = 0; i < f.data.length; i += 4) {
      const v = 224 + noise() * 31;
      f.data.set([v, v, v, 255], i);
    }
    c.putImageData(f, 0, 0);
  });
  brass.map = grit;
  enamel.map = grit;
  gold.roughnessMap = grit;

  // Batch by surface on each rigid part.
  const parts = new Map<T.Material, T.BufferGeometry[]>();
  function add(m: T.Material, g: T.BufferGeometry) {
    if (!parts.has(m)) parts.set(m, []);
    parts.get(m)!.push(g);
    return g;
  }
  function finishPart(parent: T.Group) {
    for (const [m, list] of parts) {
      const g =
        list.length === 1 ? list[0] : mergeGeometries(list.map((o) => (o.index ? o.toNonIndexed() : o)));
      parent.add(new T.Mesh(g, m));
    }
    parts.clear();
  }
  function ring(m: T.Material, r: number, w: number, z: number) {
    return add(m, new T.TorusGeometry(r, w, 8, 98).translate(0, 0, z));
  }
  function disc(m: T.Material, r: number, h: number, z: number) {
    return add(m, new T.CylinderGeometry(r, r, h, 96).rotateX(tau / 4).translate(0, 0, z));
  }
  function foot(m: T.Material, r: number, b: number, h: number, y: number) {
    add(m, new T.CylinderGeometry(r, b, h, 80).translate(0, y, 0));
  }
  function knob(m: T.Material, x: number, r: number, w: number) {
    return add(m, new T.CylinderGeometry(r, r, w, 36).rotateZ(tau / 4).translate(x, 0, 0));
  }
  const axis = 0.538;
  // Turned pedestal, stepped foot and a curved fork with two clamping screws.
  foot(black, 0.972, 1.004, 0.063, -1.934);
  foot(brass, 0.965, 0.986, 0.07, -1.875);
  foot(gold, 0.96, 0.975, 0.025, -1.838);
  foot(enamel, 0.822, 0.948, 0.148, -1.758);
  foot(brass, 0.794, 0.847, 0.052, -1.676);
  foot(gold, 0.78, 0.791, 0.024, -1.644);
  foot(black, 0.57, 0.77, 0.042, -1.624);
  foot(gold, 0.422, 0.494, 0.037, -1.581);
  foot(bronze, 0.265, 0.392, 0.059, -1.543);
  const stem = [
    [0.257, -1.52],
    [0.278, -1.49],
    [0.186, -1.462],
    [0.174, -1.401],
    [0.096, -1.317],
    [0.143, -1.234],
    [0.156, -1.183],
    [0.224, -1.16],
    [0.231, -1.117],
    [0.17, -1.066],
  ];
  add(
    brass,
    new T.LatheGeometry(
      stem.map(([r, y]) => new T.Vector2(r, y)),
      48,
    ),
  );
  for (const [r, y] of [stem[1], stem[3], stem[6], stem[8]]) foot(gold, r + 0.009, r + 0.009, 0.021, y);
  finishPart(stage);
  const fork = new T.Group();
  fork.position.y = axis;
  stage.add(fork);
  for (const [m, r, w, z] of [
    [brass, 1.573, 0.059, 0],
    [gold, 1.565, 0.022, 0.054],
    [gold, 1.578, 0.017, -0.052],
  ] as const) {
    add(m, new T.TorusGeometry(r, w, 10, 84, tau / 2).rotateZ(tau / 2).translate(0, 0, z));
  }
  for (const side of [-1, 1]) {
    knob(black, side * 1.564, 0.128, 0.263);
    knob(brass, side * 1.581, 0.223, 0.156);
    knob(gold, side * 1.652, 0.226, 0.035);
    knob(enamel, side * 1.705, 0.189, 0.081);
    knob(gold, side * 1.758, 0.119, 0.04);
    knob(brass, side * 1.821, 0.095, 0.115);
    knob(gold, side * 1.86, 0.126, 0.052);
    knob(black, side * 1.894, 0.083, 0.021);
    for (let j = 0; j < 20; j++) {
      add(
        brass,
        new T.BoxGeometry(0.073, 0.017, 0.014).translate(side * 1.701, 0.189, 0).rotateX((j * tau) / 20),
      );
    }
  }
  finishPart(fork);
  const swivel = new T.Group();
  fork.add(swivel);
  disc(bronze, 1.427, 0.283, 0);
  disc(enamel, 1.458, 0.155, 0);
  for (const side of [-1, 1]) {
    ring(gold, 1.436, 0.028, 0.091 * side);
    ring(brass, 1.393, 0.051, 0.149 * side);
    ring(gold, 1.347, 0.022, 0.162 * side);
    ring(black, 1.309, 0.026, 0.157 * side);
  }

  // The barrel and diaphragm face the reader at the start.
  disc(black, 1.301, 0.101, 0.17);
  disc(enamel, 1.266, 0.089, 0.212);
  for (let i = 0; i < 8; i++) {
    const a = (tau * (i + 0.5)) / 8;
    const x = 1.175 * Math.sin(a),
      y = 1.175 * Math.cos(a);
    add(gold, new T.CylinderGeometry(0.048, 0.048, 0.036, 18).rotateX(tau / 4).translate(x, y, 0.262));
    add(black, new T.BoxGeometry(0.069, 0.011, 0.01).rotateZ(a + 0.37).translate(x, y, 0.278));
  }
  ring(brass, 1.263, 0.028, 0.256);
  ring(gold, 1.229, 0.009, 0.26);
  ring(gold, 1.11, 0.012, 0.26);
  disc(brass, 1.08, 0.13, 0.283);
  disc(black, 1.031, 0.322, 0.461);
  for (let i = 0; i < 84; i++) {
    add(black, new T.BoxGeometry(0.043, 0.046, 0.193).translate(0, 1.032, 0.477).rotateZ((i * tau) / 84));
  }
  ring(gold, 1.063, 0.02, 0.343);
  ring(gold, 1.017, 0.025, 0.592);
  ring(brass, 1.009, 0.023, 0.629);
  ring(silver, 0.97, 0.012, 0.626);
  ring(gold, 0.84, 0.017, 0.632);
  for (let i = 0; i < 96; i++) {
    const long = i % 4 === 0;
    add(
      long ? gold : silver,
      new T.BoxGeometry(long ? 0.014 : 0.008, long ? 0.072 : 0.035, 0.006)
        .translate(0, long ? 0.912 : 0.896, 0.626)
        .rotateZ((tau * i) / 96),
    );
  }
  disc(black, 0.81, 0.029, 0.634);
  ring(bronze, 0.786, 0.038, 0.645);
  ring(silver, 0.733, 0.007, 0.658);
  finishPart(swivel);
  const iris = new T.Group();
  swivel.add(iris);
  const blades = [finish(0x284662, 0.71), finish(0x527485, 0.78), finish(0x35526d, 0.73)];
  for (let i = 0; i < 9; i++) {
    const a = tau / 9;
    const vane = new T.Shape();
    vane.moveTo(0.34, 0);
    vane.lineTo(0.34 * Math.cos(a), 0.34 * Math.sin(a));
    vane.quadraticCurveTo(0.121, 0.45, -0.247, 0.666);
    vane.absarc(0, 0, 0.71, 1.926, 1.926 - a, true);
    vane.quadraticCurveTo(0.383, 0.269, 0.34, 0);
    add(blades[i % 3], new T.ShapeGeometry(vane, 14).rotateZ(a * i).translate(0, 0, 0.656));
  }
  disc(finish(0x030916, 0.18, 0.54), 0.329, 0.016, 0.656);
  finishPart(iris);

  // The same slightly curved glass treatment catches a warm and a cold
  // reflection on the optical surfaces as their normals pass the key lights.
  function glass(r: number, z: number, front: boolean) {
    const shine = paint(512, 512, (c) => {
      const g = c.createRadialGradient(252, 288, 32, 256, 256, 254);
      g.addColorStop(0, "#08224800");
      g.addColorStop(0.66, "#28669022");
      g.addColorStop(0.85, front ? "#379af590" : "#bee7ff39");
      g.addColorStop(1, "#e4faff1e");
      c.fillStyle = g;
      c.fillRect(0, 0, 512, 512);
      c.save();
      c.translate(123, 97);
      c.rotate(-0.74);
      c.scale(1, 0.28);
      const streak = c.createRadialGradient(0, 0, 5, 0, 0, 154);
      streak.addColorStop(0, "#eaffffcf");
      streak.addColorStop(1, "#cfeaff00");
      c.fillStyle = streak;
      c.fillRect(-155, -155, 310, 310);
      c.restore();
      if (front) {
        c.fillStyle = "#f1fbffbb";
        c.beginPath();
        c.arc(167, 142, 17, 0, tau);
        c.fill();
        c.fillStyle = "#ffc06d77";
        c.beginPath();
        c.arc(375, 374, 24, 0, tau);
        c.fill();
      } else {
        const glint = c.createLinearGradient(0, 0, 510, 338);
        glint.addColorStop(0, "#fff4d900");
        glint.addColorStop(0.21, "#fff4d973");
        glint.addColorStop(0.27, "#fffff818");
        glint.addColorStop(0.43, "#fff4d900");
        c.fillStyle = glint;
        c.fillRect(0, 0, 512, 512);
      }
    });
    const pane = new T.Mesh(
      new T.SphereGeometry(r, 64, 28, 0, tau, 0, Math.PI / 2).rotateX(Math.PI / 2),
      new T.MeshBasicMaterial({ map: shine, transparent: true, depthWrite: false, toneMapped: false }),
    );
    pane.scale.z = front ? 0.17 : 0.031;
    pane.position.z = z;
    const pos = pane.geometry.getAttribute("position"),
      uv = pane.geometry.getAttribute("uv");
    for (let i = 0; i < pos.count; i++) uv.setXY(i, 0.5 + pos.getX(i) / (2 * r), 0.5 + pos.getY(i) / (2 * r));
    return pane;
  }
  const lens = glass(0.734, 0.669, true);
  swivel.add(lens);

  // Draw the far side of the room once. The seats are physical miniatures
  // in stepped rows; the aperture in the box is a source of light only.
  const hall = new T.Scene();
  const house = new T.Group();
  hall.add(house);
  const distant = paint(640, 640, (c) => {
    const g = c.createRadialGradient(320, 199, 0, 320, 199, 398);
    g.addColorStop(0, "#fffdf1");
    g.addColorStop(0.04, "#ffe7b0");
    g.addColorStop(0.14, "#d39562");
    g.addColorStop(0.4, "#5a4942");
    g.addColorStop(1, "#152235");
    c.fillStyle = g;
    c.fillRect(0, 0, 640, 640);
    for (const side of [-1, 1]) {
      const x = 320 + side * 193;
      c.fillStyle = "#f5d399";
      c.fillRect(x - 3, 165, 6, 225);
      for (let j = 0; j < 7; j++) {
        c.fillStyle = j % 2 ? "#8b4e34" : "#693627";
        c.fillRect(x + side * j * 27 + side * 6, 110, side * 26, 260);
      }
    }
    const glow = c.createLinearGradient(0, 176, 0, 329);
    glow.addColorStop(0, "#ffd18899");
    glow.addColorStop(1, "#ffd18800");
    c.fillStyle = glow;
    c.beginPath();
    c.moveTo(320, 194);
    c.lineTo(63, 330);
    c.lineTo(578, 330);
    c.fill();
    c.fillStyle = "#452922";
    c.fillRect(0, 348, 640, 292);
  });
  hall.background = distant;
  const flood = new T.DirectionalLight(0xffdfae, 3.8);
  flood.position.set(1, 5, 1.4);
  hall.add(flood, new T.HemisphereLight(0xffe6db, 0xfd8368, 0.84));
  const burgundy = finish(0xb4152c, 0.05, 0.8),
    frame = finish(0xbf7237, 0.39, 0.51);
  const aisle = finish(0x461e17, 0.2, 0.72);
  for (let j = 0; j < 4; j++) {
    for (let i = -4; i <= 4; i++) {
      const x = (i + (j % 2) * 0.47) * 0.84,
        y = -1.24 + j * 0.252 - 0.032 * x * x,
        z = 1.22 - 0.89 * j;
      const chair = new RoundedBoxGeometry(0.741, 0.89, 0.203, 1, 0.094);
      const p = chair.getAttribute("position");
      for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) - p.getX(k) ** 2 * 0.52);
      chair.computeVertexNormals();
      add(frame, chair.clone().translate(x, y, z));
      add(burgundy, chair.scale(0.941, 0.96, 1).translate(x, y - 0.01, z + 0.049));
      add(aisle, new T.BoxGeometry(0.797, 0.22, 0.606).translate(x, y - 0.297, z + 0.324));
      add(burgundy, new RoundedBoxGeometry(0.718, 0.154, 0.529, 1, 0.062).translate(x, y - 0.224, z + 0.397));
    }
  }
  finishPart(house);
  const interior = new T.WebGLRenderTarget(512, 512, { samples: 2 });
  const view = new T.PerspectiveCamera(45, 1, 0.1, 30);
  view.position.z = 7.1;
  renderer.setRenderTarget(interior);
  renderer.render(hall, view);
  renderer.setRenderTarget(null);
  house.traverse((o) => {
    if (o instanceof T.Mesh) o.geometry.dispose();
  });
  burgundy.dispose();
  frame.dispose();
  aisle.dispose();
  const reverse = new T.Group();
  reverse.rotation.x = Math.PI;
  swivel.add(reverse);
  const image = new T.Mesh(
    new T.CircleGeometry(1.307, 96),
    new T.MeshBasicMaterial({ map: interior.texture, toneMapped: false }),
  );
  image.position.z = 0.159;
  reverse.add(image, glass(1.307, 0.165, false));
  const mirror = interior.texture;
  mirror.center.set(0.5, 0.5);
  mirror.repeat.set(0.84, 0.84);

  // Title spread. Its only lettering is the reference itself. Both pages
  // have a shaped gutter, bowed paper block and a separate cloth cover.
  const book = new T.Group();
  scene.add(book);
  const binding = finish(0x641a22, 0.07, 0.55);
  binding.side = T.DoubleSide;
  const pageEdge = finish(0xe4b565, 0.44, 0.51);
  const leaves = finish(0xf4ca85, 0.16, 0.7);
  // Gold tooling appears only if the reader turns the book over.
  const tooling = finish(0xc49247, 0.63, 0.4);
  tooling.map = paint(384, 448, (c) => {
    c.strokeStyle = c.fillStyle = "#fff4d8";
    for (const inset of [26, 35]) {
      c.lineWidth = inset === 26 ? 4 : 2;
      c.strokeRect(inset, inset, 384 - 2 * inset, 448 - 2 * inset);
    }
    for (const x of [35, 349])
      for (const y of [35, 413]) {
        c.beginPath();
        c.arc(x, y, 10, 0, tau);
        c.fill();
      }
    c.translate(192, 224);
    for (let i = 0; i < 16; i++) {
      c.rotate(tau / 16);
      c.beginPath();
      c.ellipse(0, 59, 6, i % 2 ? 31 : 48, 0, 0, tau);
      c.stroke();
    }
    c.beginPath();
    c.arc(0, 0, 18, 0, tau);
    c.fill();
  });
  tooling.alphaTest = 0.5;
  tooling.side = T.BackSide;
  const covers: T.Group[] = [];
  for (const side of [-1, 1]) {
    const page = new T.Group();
    covers.push(page);
    book.add(page);
    const paper = paint(640, 760, (c) => {
      const g = c.createLinearGradient(0, 0, 640, 0);
      g.addColorStop(0, side > 0 ? "#a77542" : "#d2ad71");
      g.addColorStop(0.1, "#e8c994");
      g.addColorStop(0.49, "#fff1c8");
      g.addColorStop(0.91, "#ead1a2");
      g.addColorStop(1, side < 0 ? "#9b6b3b" : "#d4ad71");
      c.fillStyle = g;
      c.fillRect(0, 0, 640, 760);
      for (let i = 0; i < 18000; i++) {
        c.fillStyle = i % 2 ? "#7a452015" : "#fffffb46";
        c.fillRect(noise() * 640, noise() * 760, noise() * 3, 1);
      }
      c.strokeStyle = "#966233";
      c.lineWidth = 3;
      c.strokeRect(48, 52, 544, 656);
      c.lineWidth = 1.5;
      c.strokeRect(59, 63, 522, 634);
      c.fillStyle = "#8d4226";
      for (const x of [59, 581])
        for (const y of [63, 697]) {
          c.save();
          c.translate(x, y);
          c.rotate(Math.PI / 4);
          c.fillRect(-10, -10, 20, 20);
          c.restore();
        }
      for (const bottom of [-1, 1]) {
        c.save();
        c.translate(320, 380 + bottom * 157);
        c.scale(1, -bottom);
        for (const direction of [-1, 1]) {
          c.save();
          c.scale(direction, 1);
          c.beginPath();
          c.moveTo(6, 0);
          c.bezierCurveTo(85, -48, 131, 37, 202, -14);
          c.stroke();
          for (let j = 0; j < 6; j++) {
            const t = j / 6,
              u = 1 - t;
            const x = u ** 3 * 6 + 3 * u * u * t * 85 + 3 * u * t * t * 131 + 202 * t ** 3;
            const y = -144 * u * u * t + 111 * u * t * t - 14 * t ** 3;
            c.save();
            c.translate(x, y);
            c.rotate(-1.07 + t * 0.52);
            c.beginPath();
            c.ellipse(17, 0, 17, 5, 0, 0, tau);
            c.fill();
            c.restore();
          }
          c.restore();
        }
        c.beginPath();
        c.moveTo(0, 14);
        c.lineTo(12, 0);
        c.lineTo(0, -38);
        c.lineTo(-12, 0);
        c.closePath();
        c.fill();
        c.restore();
      }
      c.textAlign = "center";
      c.textBaseline = "middle";
      // A matched pair of imagined shots, sketched on the album's curved leaves.
      const ink = "#332126";
      const red = "#8b3021";
      c.font = "bold 62px Georgia, serif";
      c.fillStyle = red;
      c.fillText(side < 0 ? "I" : "II", 320, 138);
      c.fillRect(84, 242, 472, 276);
      c.save();
      c.beginPath();
      c.rect(92, 250, 456, 260);
      c.clip();
      const wash = c.createLinearGradient(0, 250, 0, 510);
      if (side < 0) {
        wash.addColorStop(0, "#396072");
        wash.addColorStop(1, "#f9e4b7");
        c.fillStyle = wash;
        c.fillRect(92, 250, 456, 260);
        c.fillStyle = "#416571";
        c.fillRect(92, 442, 456, 68);
        c.fillStyle = "#fff2cc";
        c.beginPath();
        c.arc(197, 344, 36, 0, tau);
        c.fill();
        for (let i = 0; i < 80; i++)
          c.fillRect(90 + noise() * 450, 448 + noise() * 64, 4 + noise() * 66, 2);
        c.fillStyle = ink;
        c.fillRect(390, 282, 64, 119);
        for (let i = 0; i < 8; i++) {
          const x = 363 - i * 27, y = 401 + i * 14;
          c.fillStyle = "#fff2cc";
          c.fillRect(x, y, 102, 14);
          c.fillStyle = ink;
          c.fillRect(x, y, 102, 3);
          c.fillRect(x + 97, y, 5, 14);
        }
      } else {
        wash.addColorStop(0, ink);
        wash.addColorStop(1, "#b16b43");
        c.fillStyle = wash;
        c.fillRect(92, 250, 456, 260);
        c.fillStyle = "#ffda8b";
        c.beginPath();
        c.arc(320, 284, 12, 0, tau);
        c.fill();
        c.fillStyle = "#ffedbb48";
        c.beginPath();
        c.moveTo(320, 284);
        c.lineTo(580, 455);
        c.lineTo(60, 455);
        c.fill();
        for (let row = 0; row < 4; row++) {
          const size = 41 + row * 18;
          for (let j = -6; j <= 6; j++) {
            const x = 320 + (j + (row % 2) / 2) * size;
            const y = 335 + 26 * row + 6 * row ** 2 + Math.abs(x - 320) * 0.06;
            c.beginPath();
            c.roundRect(x - size * 0.46, y, size * 0.92, size, size * 0.21);
            c.fillStyle = row === 3 ? ink : red;
            c.fill();
            c.lineWidth = 4;
            c.strokeStyle = "#edb66c";
            c.stroke();
          }
        }
      }
      c.restore();
    });
    function bend(g: T.BufferGeometry) {
      const p = g.getAttribute("position");
      for (let i = 0; i < p.count; i++) {
        const u = Math.abs(p.getX(i)) / 1.788;
        p.setZ(i, p.getZ(i) + 0.161 * Math.sin(Math.PI * u ** 0.68) - 0.118 * u);
      }
      g.computeVertexNormals();
      return g;
    }
    function pageFace(z: number) {
      return bend(new T.PlaneGeometry(1.788, 2.035, 36, 2).translate(side * 0.894, 0, z));
    }
    const print = new T.MeshStandardMaterial({ map: paper, roughness: 0.89, side: T.DoubleSide });
    add(print, pageFace(0));
    const cloth = bend(new T.PlaneGeometry(1.872, 2.167, 36, 2).translate(0.936 * side, 0, -0.181));
    add(binding, cloth);
    add(tooling, cloth.clone().translate(0, 0, -0.009));
    for (const edge of [-1, 1]) {
      add(
        pageEdge,
        bend(
          new T.PlaneGeometry(1.79, 0.154, 36, 1)
            .rotateX((-edge * Math.PI) / 2)
            .translate(side * 0.895, edge * 1.017, -0.077),
        ),
      );
      for (const z of [-0.045, -0.093, -0.126]) {
        add(leaves, bend(new T.PlaneGeometry(1.79, 0.011, 36, 1).translate(side * 0.895, edge * 1.018, z)));
      }
      add(
        binding,
        bend(
          new T.PlaneGeometry(1.872, 0.068, 36, 1)
            .rotateX((-edge * Math.PI) / 2)
            .translate(0.936 * side, edge * 1.08, -0.181),
        ),
      );
    }
    add(pageEdge, new T.BoxGeometry(0.012, 2.035, 0.152).translate(side * 1.79, 0, -0.196));
    add(binding, new T.BoxGeometry(0.076, 2.156, 0.068).translate(side * 1.834, 0, -0.312));
    finishPart(page);
  }
  add(binding, new T.CylinderGeometry(0.131, 0.131, 2.18, 20).translate(0, 0, -0.147));
  for (const y of [-0.91, -0.85, 0.85, 0.91])
    add(gold, new T.TorusGeometry(0.13, 0.013, 8, 24).rotateX(tau / 4).translate(0, y, -0.147));
  const ribbon = new T.PlaneGeometry(0.126, 2.62, 2, 32);
  const ribbonPos = ribbon.getAttribute("position");
  for (let i = 0; i < ribbonPos.count; i++) {
    const t = (1.31 - ribbonPos.getY(i)) / 2.62;
    ribbonPos.setXYZ(
      i,
      ribbonPos.getX(i) + 0.134 + 0.119 * t ** 2,
      1.04 - 2.399 * t + 0.077 * Math.abs(ribbonPos.getX(i)) * smootherstep(t, 0.95, 1),
      0.124 - 0.258 * smootherstep(t, 0.84, 1),
    );
  }
  ribbon.computeVertexNormals();
  add(binding, ribbon);
  finishPart(book);

  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let page = 0,
    angle = 0,
    offset = 0,
    index = 0,
    raf = 0,
    alive = true;
  function draw() {
    const reveal = smootherstep(page, 0.04, 1);
    const spread = smootherstep(camera.aspect, 0.78, 1.51);
    const yaw = -0.445 + 0.595 * angle + 0.381 * page + offset;
    stage.rotation.set(0.113, yaw, 0);
    stage.position.set(0.66 * reveal * spread, 0.108 + 0.084 * reveal, -0.902 * reveal);
    swivel.rotation.x = -Math.PI * angle - 0.192 * angle + 0.44 * page - 0.192;
    iris.rotation.z = 0.741 * angle + 0.227 * Math.sin(yaw);
    lens.rotation.z = -yaw * 0.33;
    mirror.offset.set(Math.sin(yaw) * 0.075, 0.031 - 0.103 * page);
    book.visible = page > 0.01;
    book.position.set(-0.28 * spread * reveal, -1.74 + 1.32 * reveal, 1.419 + reveal * 0.29);
    book.scale.setScalar(reveal);
    book.rotation.set(-0.448, -0.16 + offset, 0.043);
    for (const [i, cover] of covers.entries())
      cover.rotation.y = (i === 0 ? 1 : -1) * lerp(1.48, 0.105, reveal);
    camera.zoom = Math.min(1.015, camera.aspect / (1.017 + page * 0.189));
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
    cancelAnimationFrame(raf);
    raf = 0;
  }
  function move(to: number, instant: boolean) {
    if (!alive) return;
    stop();
    const from = offset,
      opened = page,
      facing = angle;
    const target = Number(index === 1),
      back = Number(index !== 0);
    const duration = to ? 310 : back !== facing ? 1120 : 847;
    const start = performance.now();
    function step(now: number) {
      if (!alive) return;
      const t =
        instant || reduce.matches || document.hidden ? 1 : T.MathUtils.clamp((now - start) / duration, 0, 1);
      offset = lerp(from, to, smootherstep(t, 0, 1));
      angle = lerp(facing, back, smootherstep(t, 0, 0.88));
      page = lerp(opened, target, smootherstep(t, target ? 0.213 : 0, 1));
      if (!document.hidden) draw();
      raf = t < 1 ? requestAnimationFrame(step) : 0;
    }
    if (instant || reduce.matches || document.hidden) step(start);
    else if (from !== to || opened !== target || facing !== back) raf = requestAnimationFrame(step);
  }
  function settle() {
    move(0, true);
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
    const materials = new Set<T.Material>();
    scene.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        materials.add(o.material);
      }
    });
    for (const m of materials) m.dispose();
    for (const texture of textures) texture.dispose();
    interior.dispose();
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
      if (!Number.isInteger(i) || i < 0 || i > 2) return;
      index = i;
      move(0, immediate);
    },
    turn(degrees: number, immediate: boolean) {
      if (Number.isFinite(degrees)) move(T.MathUtils.degToRad(degrees), immediate);
    },
    dispose,
  };
}
