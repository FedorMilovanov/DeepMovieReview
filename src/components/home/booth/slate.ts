import * as THREE from "three";
import { SLATE_NUMBER } from "@/lib/movie-path";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Film = { title: string; year: number; director: string };
type Brush = CanvasRenderingContext2D;

// Single-line chalk strokes for the current edition. The words are set from the
// film record. If one glyph is absent we typeset the entire line in a serif.
const strokes: Record<string, [number, string]> = {
  " ": [39, ""],
  Ш: [112, "M-2 16 Q20 -7 17 10 L6 92 Q44 84 78 90 L98 5 M53 12 L42 86 M77 89 Q87 90 103 80"],
  о: [56, "M37 39 C8 30 -9 95 18 92 C45 91 56 40 33 39 C21 43 29 66 57 53"],
  у: [62, "M12 43 Q-6 120 37 74 L51 41 C42 83 21 161 -7 136 Q-23 119 58 79"],
  Т: [81, "M-3 22 Q10 7 38 7 L88 8 L92 2 M49 11 Q39 34 22 95"],
  р: [63, "M17 38 L-8 137 M10 68 C32 22 59 30 47 67 Q32 106 11 82 Q30 99 61 74"],
  м: [80, "M-3 90 Q10 80 22 40 L26 89 L60 39 Q46 109 78 77"],
  а: [61, "M45 51 Q25 16 6 68 C-7 112 31 88 47 42 Q29 113 61 73"],
  н: [63, "M19 38 L2 93 M7 66 L45 62 M53 38 Q30 112 62 76"],
  П: [90, "M-1 19 Q21 6 80 8 Q57 116 84 84 M22 11 L4 94"],
  и: [64, "M13 40 Q-8 116 26 81 Q41 66 50 40 Q30 110 64 76"],
  т: [90, "M13 39 L1 91 C38 21 49 25 31 89 C62 25 80 21 63 77 Q60 104 89 73"],
  е: [54, "M5 72 C63 62 46 18 18 47 Q0 63 6 81 Q17 106 55 74"],
  У: [85, "M7 3 Q-4 86 41 45 L77 5 Q35 119 -4 88"],
  "0": [74, "M49 8 C12 -3 -20 98 21 93 C55 96 87 5 45 8"],
  "1": [52, "M6 38 L39 8 L19 93"],
  "4": [72, "M38 6 L3 61 Q35 57 62 60 M57 9 L38 94"],
  "9": [67, "M53 22 C33 -16 -12 54 18 56 Q46 53 55 15 Q42 69 7 95"],
  "8": [68, "M30 46 C-14 3 81 -6 54 25 C28 53 -21 71 10 92 C46 106 75 66 30 46"],
};

function chalk(c: Brush, text: string, x: number, y: number, width: number, size: number) {
  const letters = Array.from(text);
  c.save();
  c.translate(x, y);
  c.rotate(-0.027);
  c.lineCap = c.lineJoin = "round";
  c.strokeStyle = c.fillStyle = "#fff1d2";
  if (letters.some((l) => !strokes[l])) {
    c.font = "italic bold " + size + "px Georgia, serif";
    c.textAlign = "center";
    c.fillText(text, 0, size * 0.85, width);
  } else {
    const length = letters.reduce((w, l) => w + strokes[l][0], 0);
    c.scale(Math.min(size / 100, width / length), size / 100);
    c.translate(-length / 2, 0);
    for (const [i, l] of letters.entries()) {
      const [advance, line] = strokes[l];
      const p = new Path2D(line);
      c.save();
      c.translate(0, 1.8 * Math.sin(i * 5));
      c.lineWidth = 9;
      c.stroke(p);
      c.globalAlpha = 0.35;
      c.lineWidth = 4;
      c.translate(3, -2);
      c.stroke(p);
      c.restore();
      c.translate(advance, 0);
    }
  }
  c.restore();
}

function face(c: Brush, film: Film) {
  c.fillStyle = "#182122";
  c.fillRect(0, 0, 1280, 690);
  const polish = c.createLinearGradient(0, 0, 550, 690);
  polish.addColorStop(0, "#000000e0");
  polish.addColorStop(0.65, "#78858419");
  polish.addColorStop(1, "#00000055");
  c.fillStyle = polish;
  c.fillRect(0, 0, 1280, 690);
  const paint = "#dbb47c";
  c.strokeStyle = paint;
  c.lineWidth = 4;
  c.beginPath();
  for (const [x, y, u, v] of [
    [81, 76, 459, 76], [820, 76, 1199, 76],
    [54, 350, 1226, 350], [54, 494, 1226, 494],
    [407, 494, 407, 646], [772, 494, 772, 646], [430, 350, 430, 494],
  ]) {
    c.moveTo(x, y);
    c.lineTo(u, v);
  }
  c.stroke();
  function label(text: string, x: number, y: number, size: number) {
    c.font = "bold " + size + "px Arial, sans-serif";
    c.fillStyle = paint;
    c.textAlign = "center";
    const step = size * 0.09;
    const w = Array.from(text).reduce((w, l) => w + c.measureText(l).width + step, 0);
    x -= (w - step) / 2;
    for (const l of text) {
      const a = c.measureText(l).width;
      c.fillText(l, x + a / 2, y);
      x += a + step;
    }
  }
  label("MOVIE", 683, 96, 61);
  c.fillRect(495, 68, 51, 35);
  c.fill(new Path2D("M551 77 L568 68 V103 L551 94Z"));
  for (const x of [507, 536]) {
    c.beginPath();
    c.arc(x, 50, 11, 0, Math.PI * 2);
    c.stroke();
  }
  chalk(c, film.title, 647, 119, 1084, 149);
  label("РЕЖИССЁР", 244, 438, 45);
  chalk(c, film.director, 833, 369, 662, 80);
  for (const [x, title, result] of [
    [233, "СЦЕНА", SLATE_NUMBER], [590, "ДУБЛЬ", "01"], [994, "ГОД", String(film.year)],
  ] as const) {
    label(title, x, 547, 41);
    chalk(c, result, x, 562, 330, 94);
  }
}

function stock(width: number, height: number, paint: (c: Brush) => void, wood = false) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d");
  if (!c) throw Error("Cannot paint the slate");
  paint(c);
  let seed = 907;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  // Fine fibres and short marks left behind by a cloth.
  for (let i = 0; i < (wood ? 900 : 1900); i++) {
    const x = width * random(), y = height * random();
    c.strokeStyle = i % 3 ? "#110900" : "#f0e2d5";
    c.globalAlpha = random() * (wood ? 0.19 : 0.055);
    c.lineWidth = random() * (wood ? 2 : 5);
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + 54, y - 2, x + random() * 200, y + (wood ? 1 : -random() * 40));
    c.stroke();
  }
  c.resetTransform();
  const pixels = c.getImageData(0, 0, width, height);
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    const grain = (random() - 0.5) * (data[i] > 100 ? 64 : 24);
    data[i] += grain;
    data[i + 1] += grain;
    data[i + 2] += grain;
  }
  c.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// A studio prop for the MOVIE reading, not a reconstruction of a production slate.
export function makeSlate(film: Film) {
  const root = new THREE.Group();
  const arm = new THREE.Group();
  const pivot = -1.27;
  arm.position.set(pivot, 0.87, 0);
  root.add(arm);
  const metal = (color: number, metalness: number, roughness: number) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const brass = metal(0xdba95d, 0.81, 0.36);
  const patina = metal(0x865229, 0.7, 0.48);
  const black = metal(0x191816, 0.42, 0.56);
  const slate = new THREE.MeshStandardMaterial({
    map: stock(1024, 552, (c) => {
      c.scale(0.8, 0.8);
      face(c, film);
    }), roughness: 0.88,
  });
  const oak = new THREE.MeshStandardMaterial({
    map: stock(512, 96, (c) => {
      c.fillStyle = "#653515";
      c.fillRect(0, 0, 512, 96);
    }, true), roughness: 0.59,
  });
  const stripes = new THREE.MeshStandardMaterial({
    map: stock(1024, 96, (c) => {
      c.fillStyle = "#161615";
      c.fillRect(0, 0, 1024, 96);
      c.fillStyle = "#f3e5cb";
      for (let x = 81; x < 1024; x += 167) {
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x + 83, 0);
        c.lineTo(x + 146, 96);
        c.lineTo(x + 63, 96);
        c.fill();
      }
    }, true), roughness: 0.66,
  });
  // Batch fasteners, rails and end caps once. Only the pivot moves during playback.
  const groups = new Map<THREE.Material, THREE.BufferGeometry[]>();
  function add(g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) {
    const list = groups.get(m) ?? [];
    list.push((g.index ? g.toNonIndexed() : g).translate(x, y, z));
    groups.set(m, list);
  }
  function finish(parent: THREE.Group) {
    for (const [material, list] of groups) {
      const g = mergeGeometries(list);
      parent.add(new THREE.Mesh(g, material));
      for (const part of list) part.dispose();
    }
    groups.clear();
  }
  function box(w: number, h: number, d: number, r: number) {
    return new RoundedBoxGeometry(w, h, d, 1, r);
  }
  function screw(x: number, y: number, z: number, r: number, angle: number) {
    const disc = (size: number, h: number) =>
      new THREE.CylinderGeometry(size * 0.87, size, h, 18).rotateX(Math.PI / 2);
    add(disc(r * 1.27, 0.009), black, x, y, z);
    add(disc(r, 0.015), brass, x, y, z + 0.01);
    add(new THREE.BoxGeometry(r * 1.6, r * 0.22, 0.002).rotateZ(angle), black, x, y, z + 0.018);
  }
  add(box(2.71, 1.51, 0.09, 0.02), oak, 0, -0.25, 0);
  add(box(2.67, 1.465, 0.02, 0.009), black, 0, -0.26, 0.045);
  add(new THREE.PlaneGeometry(2.65, 1.43), slate, 0, -0.264, 0.0555);
  for (const s of [-1, 1]) {
    for (const y of [-0.91, 0.33]) screw(s * 1.25, y, 0.058, 0.022, s * 0.5 + y);
  }
  function stick(x: number, y: number, moving: boolean) {
    // The tongue is rounded about the actual pin, so the bottom corner
    // cannot pass through the fixed jaw when the clapper swings open.
    const cut = moving ? 0.13 : 0;
    if (moving) {
      add(new THREE.CylinderGeometry(0.124, 0.124, 0.196, 24).rotateX(Math.PI / 2), oak, 0, 0, 0);
    }
    add(box(2.8 - cut, 0.25, 0.198, 0.019), oak, x + cut / 2, y, 0);
    const panel = new THREE.PlaneGeometry(2.772 - cut, 0.224);
    const uv = panel.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      if (moving) uv.setX(i, 1 - (1 - uv.getX(i)) * (1 - cut / 2.772));
      else uv.setY(i, 1 - uv.getY(i));
    }
    add(panel, stripes, x + cut / 2, y, 0.1);
    add(box(0.036, 0.257, 0.205, 0.008), patina, x + 1.376, y, 0);
    screw(x + 1.305, y, 0.104, 0.021, 0.53);
  }
  stick(0, 0.614, false);
  const hinge = new THREE.Shape();
  hinge.moveTo(-1.4, 0.51);
  hinge.lineTo(-1.4, 0.87);
  hinge.absarc(pivot, 0.87, 0.13, Math.PI, 0.43, true);
  hinge.lineTo(-0.925, 0.534);
  hinge.quadraticCurveTo(-0.91, 0.49, -0.96, 0.49);
  hinge.lineTo(-1.38, 0.49);
  hinge.closePath();
  const plate = new THREE.ExtrudeGeometry(hinge, {
    depth: 0.025, bevelSegments: 2, bevelSize: 0.005, bevelThickness: 0.005, curveSegments: 10,
  });
  add(plate.clone(), patina, 0, 0, -0.135);
  add(plate, patina, 0, 0, 0.11);
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 18).rotateX(Math.PI / 2), brass, pivot, 0.87, 0);
  screw(-1.315, 0.59, 0.145, 0.039, 0.7);
  screw(-1.065, 0.59, 0.145, 0.039, -0.23);
  add(new THREE.TorusGeometry(0.093, 0.009, 6, 28), brass, pivot, 0.87, 0.142);
  screw(pivot, 0.87, 0.148, 0.066, -0.84);
  finish(root);
  stick(-pivot, 0, true);
  finish(arm);
  function focus(t: number) {
    arm.rotation.z = (1 - THREE.MathUtils.clamp(t, 0, 1)) * Math.PI / 9;
  }
  focus(0);
  return { root, focus };
}
