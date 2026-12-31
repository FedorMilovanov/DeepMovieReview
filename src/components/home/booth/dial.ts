import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// An editorial prop, with a scale shared by the engraved face and the moving hand.
// No telemetry, dashboard design or readings are taken from the film.
const angle = (rpm: number) => ((rpm - 4.5) * Math.PI) / 6;

function makeFace() {
  const face = document.createElement("canvas");
  face.width = face.height = 1536;
  const c = face.getContext("2d")!;
  c.translate(768, 768);
  const plate = c.createRadialGradient(-180, -400, 40, 0, 0, 768);
  plate.addColorStop(0, "#263642");
  plate.addColorStop(0.49, "#14202a");
  plate.addColorStop(0.94, "#0b121a");
  plate.addColorStop(1, "#020408");
  c.fillStyle = plate;
  c.fillRect(-768, -768, 1536, 1536);
  function arc(radius: number, width: number, ink: string, from = 0, to = Math.PI * 2) {
    c.beginPath();
    c.arc(0, 0, radius, from, to);
    c.strokeStyle = ink;
    c.lineWidth = width;
    c.stroke();
  }
  for (let r = 120; r < 448; r += 6) arc(r, 2, "#c3dbf40e");
  arc(450, 3, "#02060b");
  arc(454, 2, "#476073");
  arc(731, 4, "#869ca6");
  arc(704, 12, "#d44437", angle(7) - Math.PI / 2, angle(9) - Math.PI / 2);
  c.textAlign = "center";
  c.textBaseline = "middle";
  const white = "#fbf6e5";
  for (let i = 0; i <= 90; i++) {
    const a = angle(i / 10);
    const major = i % 10 === 0;
    const length = major ? 88 : i % 5 === 0 ? 56 : 29;
    const width = major ? 22 : i % 5 === 0 ? 10 : 6;
    c.save();
    c.rotate(a);
    c.fillStyle = i >= 70 ? "#ff5647" : major ? white : "#b2c5ce";
    c.fillRect(-width / 2, -692, width, length);
    c.restore();
    if (major) {
      c.fillStyle = i >= 70 ? "#ff634c" : white;
      c.font = "italic 700 126px Arial, sans-serif";
      c.fillText(String(i / 10), 526 * Math.sin(a), -526 * Math.cos(a) + 4);
    }
  }
  c.fillStyle = white;
  c.font = "bold 63px Arial, sans-serif";
  c.fillText("M O V I E", 0, -295);
  c.fillStyle = "#b5c7d1";
  c.font = "46px Arial, sans-serif";
  c.fillText("× 1000  об/мин", 0, 311);
  // A pair of slotted mounting screws.
  for (const x of [-200, 200]) {
    c.save();
    c.translate(x, 553);
    c.rotate(x / 180);
    c.fillStyle = "#677785";
    c.beginPath();
    c.arc(0, 0, 24, 0, 2 * Math.PI);
    c.fill();
    arc(26, 6, "#030708");
    arc(21, 3, "#c2cfdb", 0, 3);
    c.fillStyle = "#080e14";
    c.fillRect(-18, -5, 36, 10);
    c.restore();
  }
  const map = new T.CanvasTexture(face);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function mountDial(canvas: HTMLCanvasElement, failed: () => void) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const eye = new T.PerspectiveCamera(31, 1, 0.1, 50);
  const scene = new T.Scene();
  const dial = new T.Group();
  scene.add(dial);
  const room = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(room, 0.04, 0.1, 100, { size: 64 });
  pmrem.dispose();
  room.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.83;
  for (const [color, strength, x, y, z] of [
    [0xfff9ee, 3, -4, 6, 3],
    [0x81baff, 4, -3, 1, -3],
    [0xd8eaff, 5, 3, 5, -4],
  ]) {
    const lamp = new T.DirectionalLight(color, strength);
    lamp.position.set(x, y, z);
    scene.add(lamp);
  }

  const steel = new T.MeshStandardMaterial({ color: 0xbac6d0, metalness: 0.98, roughness: 0.18 });
  const graphite = new T.MeshStandardMaterial({ color: 0x202732, metalness: 0.79, roughness: 0.38 });
  const black = new T.MeshStandardMaterial({ color: 0x080c10, metalness: 0.6, roughness: 0.6 });
  const map = makeFace();
  function part(geometry: T.BufferGeometry, material: T.Material, z: number) {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.z = z;
    dial.add(mesh);
    return mesh;
  }
  function drum(radius: number, z: number, depth: number, finish: T.Material) {
    part(new T.CylinderGeometry(radius, radius, depth, 128), finish, z).rotation.x = Math.PI / 2;
  }
  function lip(radius: number, z: number, tube: number, finish: T.Material) {
    part(new T.TorusGeometry(radius, tube, 12, 144), finish, z);
  }
  drum(1.7, -0.69, 1.65, graphite);
  lip(1.64, -1.47, 0.085, black);
  lip(1.69, -1.32, 0.025, steel);
  lip(1.69, -0.34, 0.03, steel);
  // Deep radial fluting along the rear shell, all in one draw call.
  const ribs = new T.InstancedMesh(new T.BoxGeometry(0.061, 0.07, 0.78), graphite, 120);
  const matrix = new T.Matrix4();
  for (let i = 0; i < ribs.count; i++) {
    const a = (2 * Math.PI * i) / ribs.count;
    matrix.makeRotationZ(a).setPosition(1.7 * Math.cos(a), 1.7 * Math.sin(a), -0.82);
    ribs.setMatrixAt(i, matrix);
  }
  dial.add(ribs);
  drum(1.88, 0.06, 0.48, black);
  lip(1.85, -0.16, 0.042, steel);
  lip(1.84, 0.05, 0.07, graphite);
  lip(1.86, 0.24, 0.056, steel);
  lip(1.79, 0.31, 0.084, steel);
  lip(1.827, 0.387, 0.009, graphite);
  lip(1.764, 0.389, 0.006, graphite);
  lip(1.71, 0.353, 0.016, steel);
  lip(1.684, 0.33, 0.045, graphite);
  lip(1.641, 0.314, 0.02, steel);
  part(new T.CircleGeometry(1.68, 128), new T.MeshBasicMaterial({ map, toneMapped: false }), 0.301);
  const hand = new T.Shape();
  hand.moveTo(-0.06, -0.46);
  hand.lineTo(0.06, -0.46);
  hand.lineTo(0.017, 1.49);
  hand.lineTo(-0.017, 1.49);
  hand.closePath();
  const needle = part(
    new T.ExtrudeGeometry(hand, { depth: 0.025, bevelThickness: 0.007, bevelSize: 0.007, bevelSegments: 2 }),
    new T.MeshStandardMaterial({ color: 0xbb1404, emissive: 0xe51308, roughness: 0.42, toneMapped: false }),
    0.343,
  );
  const shadow = part(
    new T.ShapeGeometry(hand),
    new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.7 }),
    0.305,
  );
  shadow.position.set(0.03, -0.036, 0.305);
  drum(0.244, 0.35, 0.074, graphite);
  lip(0.21, 0.398, 0.021, steel);
  drum(0.174, 0.392, 0.048, black);
  lip(0.155, 0.415, 0.009, graphite);
  drum(0.075, 0.42, 0.032, steel);
  const glass = new T.MeshPhysicalMaterial({
    color: 0x4275a0,
    roughness: 0.15,
    metalness: 0.8,
    opacity: 0.16,
    transparent: true,
    depthWrite: false,
  });
  const crystal = part(new T.SphereGeometry(1.65, 96, 24, 0, 2 * Math.PI, 0, Math.PI / 2), glass, 0.346);
  crystal.scale.y = 0.18;
  crystal.rotation.x = Math.PI / 2;

  let current = 0,
    goal = 0,
    frame = 0,
    before = 0;
  function draw() {
    dial.rotation.set(0.19 - 0.16 * current, -0.53 + 0.49 * current, -0.042 * (1 - current));
    dial.position.x = -0.12 * (1 - current);
    needle.rotation.z = shadow.rotation.z = -angle(0.9 + 6.7 * current);
    eye.position.z = (8.55 - 0.58 * current) / Math.min(1, eye.aspect);
    renderer.render(scene, eye);
  }
  function resize() {
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height) return;
    eye.aspect = width / height;
    eye.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8, 1300 / Math.max(width, height)));
    renderer.setSize(width, height, false);
    draw();
  }
  function tick(now: number) {
    const dt = before ? (now - before) / 1000 : 0.016;
    before = now;
    current += (goal - current) * (1 - Math.exp(-dt * 9));
    if (Math.abs(goal - current) < 0.001) {
      current = goal;
      frame = before = 0;
      canvas.dataset.settled = "true";
    } else frame = requestAnimationFrame(tick);
    draw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  canvas.addEventListener("webglcontextlost", failed);
  resize();
  return {
    pose(high: boolean, instant = false) {
      goal = Number(high);
      if (instant) {
        cancelAnimationFrame(frame);
        current = goal;
        frame = before = 0;
        canvas.dataset.settled = "true";
        draw();
      } else if (!frame) {
        canvas.dataset.settled = "false";
        frame = requestAnimationFrame(tick);
      }
    },
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", failed);
      const finishes = new Set<T.Material>();
      dial.traverse((piece) => {
        if (piece instanceof T.Mesh) {
          piece.geometry.dispose();
          finishes.add(piece.material);
        }
      });
      ribs.dispose();
      finishes.forEach((material) => material.dispose());
      map.dispose();
      environment.dispose();
      // The canvas may be reused by the next mount. Clear texture unpack flags.
      if (!renderer.getContext().isContextLost()) renderer.resetState();
      renderer.dispose();
      // React replaces the canvas on film or quality changes. Retire that
      // context now, without invalidating a connected canvas on effect replay.
      if (!canvas.isConnected) renderer.forceContextLoss();
    },
  };
}
