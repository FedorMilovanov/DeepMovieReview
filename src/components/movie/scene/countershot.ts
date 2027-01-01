import * as T from "three";
import { reverseProp, type ReverseProp } from "./reverse";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// A conversation seen from the auditorium, then from either side of the axis.
// The two chairs stay put. Camera, key light and lens flare change together.
export function mountCountershot(canvas: HTMLCanvasElement, onLost: () => void, prop?: ReverseProp) {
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
  const camera = new T.PerspectiveCamera(20, 1, 0.1, 32);
  const pmrem = new T.PMREMGenerator(renderer);
  const studio = new RoomEnvironment();
  const env = pmrem.fromScene(studio, 0.045, 0.1, 80, { size: 64 });
  pmrem.dispose();
  studio.dispose();
  scene.environment = env.texture;
  scene.environmentIntensity = 0.38;
  const pi = Math.PI;
  const tau = pi * 2;
  const vector = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
  const up = vector(0, 1, 0);
  const satin = (color: number, metalness: number, roughness: number) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const gold = satin(0xe4b575, 0.78, 0.28);
  const bronze = satin(0x9a5c2e, 0.67, 0.34);
  const iron = satin(0x1e2732, 0.6, 0.36);
  const ebony = satin(0x1f1415, 0.16, 0.47);
  const gunmetal = satin(0x38414a, 0.68, 0.26);
  const textures = new Set<T.Texture>();
  let seed = 120;
  const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function paint(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    if (!ctx) throw Error("No 2D context");
    draw(ctx);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    textures.add(map);
    return map;
  }
  const walnut = new T.MeshStandardMaterial({
    roughness: 0.37,
    metalness: 0.1,
    map: paint(256, 512, (c) => {
      c.fillStyle = "#7d3b1a";
      c.fillRect(0, 0, 256, 512);
      for (let i = 0; i < 1000; i++) {
        const x = noise() * 280 - 12;
        c.strokeStyle = noise() < 0.65 ? "#33140837" : "#ffc77d44";
        c.lineWidth = 0.2 + noise() * 1.7;
        c.beginPath();
        for (let j = 0; j <= 32; j++) {
          c.lineTo(
            x + Math.cos(j * 0.17 + x * 0.07) * 5 + 3 * Math.sin(j * 0.26 + x * 0.14) + noise(),
            j * 16,
          );
        }
        c.stroke();
      }
    }),
  });
  const pigments = [0x098685, 0x9d1c35];
  const panels = pigments.map(
    (color) =>
      new T.MeshStandardMaterial({
        color,
        side: T.DoubleSide,
        roughness: 0.89,
        map: paint(512, 256, (c) => {
          const pixels = c.createImageData(512, 256);
          for (let y = 0; y < 256; y++)
            for (let x = 0; x < 512; x++) {
              const edge = Math.min(x, 512 - x),
                tuck = Math.min(y, 256 - y);
              const fold = 18 * Math.cos((x - 26) * 0.067 + y * 0.013) + 10 * Math.sin(x * 0.15 - y * 0.012);
              const thread = ((x + y) % 3 === 0 ? 13 : 0) + noise() * 35;
              const shade =
                179 +
                thread +
                fold * 0.36 +
                fold * Math.exp(-edge / 74) +
                16 * Math.sin((pi * y) / 256) -
                39 * Math.exp(-tuck / 13) -
                31 * Math.exp(-edge / 30);
              const k = 4 * (y * 512 + x);
              pixels.data[k] = pixels.data[k + 1] = pixels.data[k + 2] = shade;
              pixels.data[k + 3] = 255;
            }
          c.putImageData(pixels, 0, 0);
          c.fillStyle = "#16090975";
          for (const x of [36, 474]) c.fillRect(x, 0, 3, 256);
          c.lineWidth = 2;
          c.strokeStyle = "#fff6d8b8";
          c.setLineDash([5, 4]);
          for (const y of [10, 17, 238, 245]) {
            c.beginPath();
            c.moveTo(6, y);
            c.lineTo(506, y);
            c.stroke();
          }
          for (const x of [34, 42, 470, 478]) {
            c.beginPath();
            c.moveTo(x, 4);
            c.lineTo(x, 252);
            c.stroke();
          }
        }),
      }),
  );
  // Batch by finish. All hardware is stationary, including the hinges.
  const pieces = new Map<T.Material, T.BufferGeometry[]>();
  function add(m: T.Material, g: T.BufferGeometry) {
    if (!pieces.has(m)) pieces.set(m, []);
    pieces.get(m)!.push(g);
    return g;
  }
  function assemble() {
    const group = new T.Group();
    for (const [m, list] of pieces) {
      const combined = mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)));
      group.add(new T.Mesh(combined, m));
    }
    pieces.clear();
    scene.add(group);
    return group;
  }
  function billet(m: T.Material, a: T.Vector3, b: T.Vector3, width: number, depth: number, round = 0.018) {
    return add(
      m,
      new RoundedBoxGeometry(width, a.distanceTo(b), depth, 1, round)
        .applyQuaternion(new T.Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize()))
        .translate(...a.clone().lerp(b, 0.5).toArray()),
    );
  }
  function rod(m: T.Material, a: T.Vector3, b: T.Vector3, r: number, sides = 12) {
    return add(
      m,
      new T.CylinderGeometry(r, r, a.distanceTo(b), sides)
        .applyQuaternion(new T.Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize()))
        .translate(...a.clone().lerp(b, 0.5).toArray()),
    );
  }
  function roundel(m: T.Material, x: number, y: number, z: number, r: number, d: number, sides = 16) {
    return add(m, new T.CylinderGeometry(r, r, d, sides).rotateX(pi / 2).translate(x, y, z));
  }
  function pin(x: number, y: number, z: number, r: number = 0.046) {
    roundel(bronze, x, y, z, r, 0.026);
    roundel(gold, x, y, z + 0.016, r * 0.75, 0.018);
    roundel(ebony, x, y, z + 0.026, r * 0.35, 0.004);
    roundel(gold, x, y, z + 0.03, r * 0.28, 0.009, 6);
  }
  // The actual sling sags between the rails. Its back is gently bowed,
  // with small puckers where each sleeve is pulled around the post.
  function sling(m: T.Material, back: boolean) {
    const g = new T.PlaneGeometry(1, 1, 48, 16);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) * 2,
        v = p.getY(i) * 2;
      const sag = 1 - u * u;
      const wrinkle = 0.022 * Math.sin(u * 19 + v * 0.85) * Math.abs(u) ** 3;
      if (back) {
        p.setXYZ(i, u * 0.709, 2.31 + 0.301 * v - 0.055 * sag, -0.56 - 0.041 * v - 0.112 * sag + wrinkle);
      } else {
        p.setXYZ(i, u * 0.692, 1.367 - 0.115 * sag - 0.036 * v + wrinkle, -v * 0.545);
      }
    }
    p.needsUpdate = true;
    g.computeVertexNormals();
    add(m, g);
  }
  const vignette = paint(64, 64, (c) => {
    const radial = c.createRadialGradient(32, 32, 1, 32, 32, 32);
    radial.addColorStop(0, "#ffffff");
    radial.addColorStop(0.31, "#ffffffbd");
    radial.addColorStop(1, "#ffffff00");
    c.fillStyle = radial;
    c.fillRect(0, 0, 64, 64);
  });
  const shadow = new T.MeshBasicMaterial({
    map: vignette,
    color: 0x07060a,
    transparent: true,
    opacity: 0.83,
    depthWrite: false,
    toneMapped: false,
  });
  function spot(x: number, z: number, w: number, h: number) {
    add(shadow, new T.PlaneGeometry(w, h).rotateX(-pi / 2).translate(x, 0.006, z));
  }
  const highlights = panels.map(
    () =>
      new T.MeshBasicMaterial({
        map: vignette,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        color: 0xffdd9d,
        toneMapped: false,
        blending: T.AdditiveBlending,
      }),
  );
  function chair(index: number) {
    const cloth = panels[index];
    sling(cloth, true);
    sling(cloth, false);
    add(highlights[index], new T.PlaneGeometry(2.395, 2.52).rotateX(-pi / 2).translate(0, 0.002, 0));
    const hem = new T.CatmullRomCurve3(
      Array.from({ length: 11 }, (_, i) => {
        const u = (i - 5) / 5;
        return vector(
          u * 0.688,
          1.403 - 0.115 * (1 - u * u) + 0.022 * Math.sin(u * 19 - 0.85) * Math.abs(u) ** 3,
          0.544,
        );
      }),
    );
    add(cloth, new T.TubeGeometry(hem, 28, 0.016, 6));
    spot(0, 0, 2.38, 1.84);
    for (const side of [-1, 1]) {
      const x = 0.678 * side;
      spot(x, 0, 0.52, 1.892);
      // The scissor bars cross on planes separated by the depth of a rail.
      for (const z of [-0.43, 0.43]) {
        const d = z + side * 0.056;
        const a = vector(x, 0.097, d),
          b = vector(-x, 1.329, d);
        billet(walnut, a, b, 0.124, 0.099);
        const cuff = (s: number, e: number) =>
          billet(gold, a.clone().lerp(b, s), a.clone().lerp(b, e), 0.13, 0.104, 0.006);
        cuff(0.052, 0.073);
        cuff(0.913, 0.928);
        roundel(bronze, x, 0.097, z, 0.087, 0.23);
        if (z > 0) pin(x, 0.097, 0.55, 0.055);
      }
      // A low cross-rail and a brass stay between the feet.
      billet(ebony, vector(x, 0.065, -0.584), vector(x, 0.065, 0.593), 0.164, 0.111);
      for (const z of [-0.443, 0.451]) {
        rod(iron, vector(x, 0.005, z), vector(x, 0.027, z), 0.075);
        spot(x, z, 0.485, 0.553);
      }
      billet(walnut, vector(x, 1.335, -0.563), vector(x, 1.335, 0.582), 0.116, 0.13);
      billet(walnut, vector(x, 1.348, 0.378), vector(x, 1.887, 0.383), 0.089, 0.09);
      billet(walnut, vector(x, 1.29, -0.46), vector(x, 2.678, -0.63), 0.092, 0.096);
      rod(gold, vector(x, 2.636, -0.624), vector(x, 2.689, -0.631), 0.069);
      rod(bronze, vector(x, 2.679, -0.63), vector(x, 2.704, -0.633), 0.051);
      // Brass collars and adjustment hardware.
      for (const h of [1.435, 1.774]) {
        rod(gold, vector(x, h, 0.38), vector(x, h + 0.033, 0.38), 0.059);
      }
      // The brass support folds down along the outside edge.
      const stay = vector(x + 0.053 * side, 1.52, 0.092);
      rod(bronze, vector(x + 0.053 * side, 1.334, -0.287), stay, 0.022);
      rod(gold, stay, vector(x + 0.053 * side, 1.828, 0.378), 0.022);
      rod(gold, stay.clone().add(vector(-0.022, 0, 0)), stay.clone().add(vector(0.022, 0, 0)), 0.037);
      const top = 0.67 * side;
      billet(walnut, vector(top, 1.87, -0.59), vector(top, 1.87, 0.584), 0.167, 0.093, 0.03);
      billet(gold, vector(top, 1.87, 0.477), vector(top, 1.87, 0.51), 0.174, 0.096);
      pin(x, 1.335, 0.584, 0.054);
      for (const y of [2.063, 2.545]) pin(x, y, -0.516 - 0.126 * (y - 2.31), 0.033);
      // Sleeves wrap the timber at the side. The two brass stays meet
      // at a hinge just below the main scissor joint.
      billet(cloth, vector(x, 1.366, -0.529), vector(x, 1.366, 0.53), 0.134, 0.115);
      billet(cloth, vector(x, 2.008, -0.548), vector(x, 2.612, -0.626), 0.129, 0.133, 0.036);
      const hinge = vector(0, 0.301, 0.558);
      const bracket = vector(side * 0.434, 0.319, 0.558);
      rod(gold, hinge, bracket, 0.025);
      rod(bronze, vector(side * 0.434, 0.319, 0.368), bracket, 0.039);
      pin(bracket.x, bracket.y, 0.577, 0.044);
    }
    pin(0, 0.713, 0.545, 0.096);
    pin(0, 0.301, 0.587, 0.048);
    const seat = assemble();
    const sign = index ? 1 : -1;
    seat.rotation.y = -sign * 0.524;
    seat.position.set(sign * 1.17, 0, 0.105);
  }
  chair(0);
  chair(1);
  // A low circular soundstage with dark floorboards and perforated film edging.
  const floor = new T.MeshStandardMaterial({
    roughness: 0.72,
    metalness: 0.18,
    map: paint(768, 768, (c) => {
      c.fillStyle = "#21242d";
      c.fillRect(0, 0, 768, 768);
      for (let i = 0; i < 18; i++) {
        const y = i * 43;
        c.fillStyle = i % 2 ? "#1e213030" : "#906b4825";
        c.fillRect(0, y, 768, 43);
        for (let j = 0; j < 64; j++) {
          c.fillStyle = noise() < 0.65 ? "#13091328" : "#dabd9b21";
          c.fillRect(noise() * 768, y + noise() * 43, noise() * 223, 0.8);
        }
        c.fillStyle = "#171821";
        c.fillRect(0, y, 768, 2);
      }
      function pool(x: number, y: number, w: number, h: number, tone: string) {
        c.save();
        c.translate(x, y);
        c.scale(w, h);
        const wash = c.createRadialGradient(0, 0, 0, 0, 0, 1);
        wash.addColorStop(0, tone);
        wash.addColorStop(1, "transparent");
        c.fillStyle = wash;
        c.fillRect(-1, -1, 2, 2);
        c.restore();
      }
      pool(380, 490, 210, 345, "#ecad6565");
      c.translate(384, 384);
      for (const s of [-1, 1]) {
        c.save();
        c.translate(s * 164, 15);
        c.rotate(s * 0.524);
        pool(0, 0, 187, 154, "#080407eb");
        for (const x of [-95, 95]) {
          pool(x, 0, 51, 127, "#000000fc");
          pool(x, 0, 19, 104, "#000000ef");
        }
        c.restore();
      }
      pool(0, -29, 103, 71, "#08040aff");
      for (const r of [352, 361]) {
        c.strokeStyle = "#b49d64";
        c.lineWidth = r === 352 ? 1.6 : 2.4;
        c.beginPath();
        c.arc(0, 0, r, 0, tau);
        c.stroke();
      }
    }),
  });
  const platform = 2.74;
  add(floor, new T.CircleGeometry(platform, 96).rotateX(-pi / 2));
  function step(m: T.Material, r: number, y: number, depth: number) {
    add(m, new T.CylinderGeometry(r, r, depth, 96, 1, true).translate(0, y, 0));
  }
  step(gold, platform, -0.018, 0.036);
  step(iron, 2.724, -0.095, 0.125);
  step(bronze, 2.716, -0.17, 0.029);
  step(ebony, 2.684, -0.2, 0.032);
  const edge = new T.MeshStandardMaterial({
    metalness: 0.45,
    roughness: 0.43,
    map: paint(512, 48, (c) => {
      c.fillStyle = "#111921";
      c.fillRect(0, 0, 512, 48);
      c.fillStyle = "#dfbd81";
      for (let i = 0; i < 16; i++) {
        for (const y of [5, 36]) c.fillRect(i * 32 + 10, y, 12, 7);
        if (i % 4 === 0) c.fillRect(i * 32, 15, 2, 17);
      }
      c.fillStyle = "#ad794d";
      c.fillRect(0, 0, 512, 2);
      c.fillRect(0, 46, 512, 2);
    }),
  });
  edge.map!.wrapS = T.RepeatWrapping;
  edge.map!.repeat.x = 9;
  step(edge, 2.731, -0.094, 0.12);
  assemble();

  // A working fresnel and four barn doors. The reflector and the lens
  // face the front of the stage, so the flare falls off as the viewer moves.
  for (let i = 0; i < 3; i++) {
    const a = pi * 0.17 + (i * tau) / 3;
    const foot = vector(0.474 * Math.cos(a), 0.04, 0.474 * Math.sin(a));
    const joint = vector(0, 0.71, 0);
    spot(foot.x, foot.z, 0.49, 0.48);
    rod(gunmetal, foot, joint, 0.033);
    rod(gold, foot.clone().lerp(joint, 0.055), foot.clone().lerp(joint, 0.125), 0.038);
    rod(bronze, foot.clone().lerp(joint, 0.375), vector(0, 0.194, 0), 0.014);
  }
  spot(0, 0, 1.48, 1);
  rod(iron, vector(0, 0.185, 0), vector(0, 1, 0), 0.054);
  rod(gold, vector(0, 0.9, 0), vector(0, 1.726, 0), 0.034);
  for (const height of [0.21, 0.625, 0.97, 1.58]) {
    rod(bronze, vector(0, height, 0), vector(0, height + 0.069, 0), 0.076);
    pin(0, height + 0.031, 0.07, 0.033);
  }
  const tripod = assemble();
  tripod.position.z = -0.153;
  tripod.scale.y = 1.095;
  roundel(iron, 0, 2.047, -0.044, 0.326, 0.537, 48);
  for (let i = 0; i < 5; i++) {
    roundel(gunmetal, 0, 2.047, -0.201 + i * 0.057, 0.344, 0.024, 48);
  }
  roundel(bronze, 0, 2.047, 0.204, 0.36, 0.065, 48);
  roundel(gold, 0, 2.047, 0.246, 0.328, 0.04, 48);
  roundel(iron, 0, 2.047, 0.271, 0.312, 0.032, 48);
  for (const side of [-1, 1]) {
    billet(iron, vector(0, 1.657, 0), vector(side * 0.39, 1.657, 0), 0.072, 0.083);
    billet(iron, vector(side * 0.38, 1.657, 0), vector(side * 0.38, 2.09, 0), 0.066, 0.082);
    pin(side * 0.378, 2.044, 0.057, 0.048);
    rod(gold, vector(side * 0.297, 2.046, 0), vector(side * 0.413, 2.046, 0), 0.05);
  }
  for (let i = 0; i < 4; i++) {
    const door = new RoundedBoxGeometry(0.45, 0.27, 0.021, 1, 0.009);
    door
      .rotateX(0.896)
      .translate(0, 0.386, 0.327)
      .rotateZ((i * pi) / 2)
      .translate(0, 2.047, 0);
    add(gunmetal, door);
    const hinge = new T.CylinderGeometry(0.022, 0.022, 0.455, 10);
    hinge
      .rotateZ(pi / 2)
      .translate(0, 0.304, 0.227)
      .rotateZ((i * pi) / 2)
      .translate(0, 2.047, 0);
    add(gold, hinge);
  }
  const lens = new T.MeshBasicMaterial({
    toneMapped: false,
    map: paint(256, 256, (c) => {
      const glow = c.createRadialGradient(128, 128, 0, 128, 128, 128);
      glow.addColorStop(0, "#ffffff");
      glow.addColorStop(0.37, "#fff9c9");
      glow.addColorStop(0.8, "#ffc259");
      glow.addColorStop(1, "#e9873c");
      c.fillStyle = glow;
      c.fillRect(0, 0, 256, 256);
      for (let r = 22; r < 127; r += 7) {
        c.lineWidth = 2;
        c.strokeStyle = "#8b310289";
        c.beginPath();
        c.arc(128, 128, r, 0, tau);
        c.stroke();
        c.strokeStyle = "#fff8dcb8";
        c.beginPath();
        c.arc(128, 128, r + 2, 0, tau);
        c.stroke();
      }
    }),
  });
  add(lens, new T.CircleGeometry(0.293, 48).translate(0, 2.047, 0.289));
  const lamp = assemble();
  lamp.position.set(0, 0.41, -0.153);
  lamp.scale.setScalar(0.877);
  const spill = paint(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "#fffbea");
    g.addColorStop(0.16, "#ffdf899c");
    g.addColorStop(0.45, "#ffa13b45");
    g.addColorStop(1, "#ff971a00");
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  });
  function glow(w: number, h: number) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: spill,
        transparent: true,
        toneMapped: false,
        depthWrite: false,
        blending: T.NormalBlending,
      }),
    );
    sprite.position.set(0, 2.205, 0.134);
    sprite.scale.set(w, h, 1);
    scene.add(sprite);
    return sprite;
  }
  const halo = glow(1.35, 1.35);
  const flare = glow(3.125, 0.052);
  function sun(color: number, power: number, x: number, y: number, z: number) {
    const l = new T.DirectionalLight(color, power);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  }
  const fill = sun(0xffedd7, 1.75, -1, 4, 3);
  sun(0xffc895, 2.91, 2, 4, -6);
  sun(0x7dc7ff, 2.33, -4, 1, -2);
  const rim = new T.PointLight(0xffc37b, 1.12, 3.54, 1.78);
  rim.position.set(0, 1.47, 0.337);
  scene.add(rim);
  const key = new T.SpotLight(0xffecd4, 0, 8, 0.456, 0.7, 1.52);
  scene.add(key, key.target);
  const receiver = prop && reverseProp(prop);
  if (receiver) scene.add(receiver);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let index = 0,
    frame = 0,
    alive = true,
    angle = 0,
    behind = 0;
  const direction = (pose: number) => pose >= 3 ? pose - 4 : pose === 1 ? -1 : pose === 2 ? 1 : 0;
  function paintStage() {
    if (!alive || document.hidden) return;
    const turn = Math.abs(angle) * (1 - behind);
    const yaw = 0.453 * angle + behind * pi;
    const approach = T.MathUtils.smoothstep(behind, .44, 1);
    const orbit = T.MathUtils.lerp(11.04, 5.94 + Math.abs(angle) * 1.26, approach);
    const lift = 0.151 + 0.089 * turn + .315 * Math.sin(pi * behind);
    const gaze = vector(0.393 * angle * (1 - behind),
      0.88 - 0.028 * turn + .97 * approach, -.95 * approach);
    if (receiver) receiver.visible = behind > 0;
    fill.position.set(-1, 4, 3 - 6 * behind);
    camera.position.set(Math.sin(yaw) * Math.cos(lift), Math.sin(lift), Math.cos(yaw) * Math.cos(lift));
    camera.position.multiplyScalar(orbit).add(gaze);
    camera.lookAt(gaze);
    camera.zoom = Math.min(1, camera.aspect / 1.54) * (0.934 - 0.058 * turn);
    camera.updateProjectionMatrix();
    fill.intensity = 1.81 - 1.42 * turn;
    key.intensity = 17 * turn;
    key.position.set(angle * 0.7, 3.92, 2.08);
    key.target.position.set(angle * 1.39, 1.28, -0.04);
    scene.environmentIntensity = 0.36 - 0.18 * turn;
    for (let i = 0; i < 2; i++) {
      const side = i ? angle : -angle;
      highlights[i].opacity = 0.11 + 0.22 * Math.max(side, 0);
      panels[i].color.setHex(pigments[i]).multiplyScalar(1 + 0.48 * side);
    }
    halo.material.opacity = (0.63 - 0.5 * turn) * (1 - behind);
    flare.material.opacity = (0.59 - 0.55 * turn) * (1 - behind);
    renderer.render(scene, camera);
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!alive || !w || !h) return;
    camera.aspect = w / h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2, 1344 / Math.max(w, h)));
    renderer.setSize(w, h, false);
    paintStage();
  }
  function settle() {
    cancelAnimationFrame(frame);
    angle = direction(index);
    behind = Number(index >= 3);
    paintStage();
  }
  function focus(pose: number, immediate = false) {
    if (!alive || !Number.isInteger(pose) || pose < 0 || pose > (receiver ? 5 : 2)) return;
    index = pose;
    const next = direction(pose);
    const reverse = Number(pose >= 3);
    if (immediate || reduce.matches || document.hidden || (angle === next && behind === reverse)) return settle();
    cancelAnimationFrame(frame);
    const start = performance.now(),
      from = angle,
      startSide = behind;
    const duration = 615 + 174 * Math.abs(next - from) + 580 * Math.abs(reverse - startSide);
    function tick(now: number) {
      if (!alive) return;
      const t = T.MathUtils.smootherstep(now - start, 0, duration);
      angle = T.MathUtils.lerp(from, next, t);
      behind = T.MathUtils.lerp(startSide, reverse, t);
      paintStage();
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }
  const observer = new ResizeObserver(resize);
  function dispose() {
    if (!alive) return;
    alive = false;
    cancelAnimationFrame(frame);
    observer.disconnect();
    document.removeEventListener("visibilitychange", settle);
    canvas.removeEventListener("webglcontextlost", lost);
    reduce.removeEventListener("change", settle);
    const geometry = new Set<T.BufferGeometry>();
    const materials = new Set<T.Material>();
    scene.traverse((n) => {
      if (n instanceof T.Mesh || n instanceof T.Sprite) {
        geometry.add(n.geometry);
        materials.add(n.material);
      }
    });
    for (const g of geometry) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
    env.dispose();
    renderer.dispose();
    // The portrait directory and each new encounter can replace the canvas.
    // Release only a detached stage. React can still reuse a connected one.
    if (!canvas.isConnected) renderer.forceContextLoss();
  }
  function lost() {
    dispose();
    onLost();
  }
  observer.observe(canvas);
  document.addEventListener("visibilitychange", settle);
  canvas.addEventListener("webglcontextlost", lost);
  reduce.addEventListener("change", settle);
  resize();
  return { focus, dispose };
}
