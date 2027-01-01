import * as T from "three";
import { silhouettes, type Silhouette } from "@/lib/movie/silhouettes";

// Intersect two orthogonal extrusions, one thin brass plate at a time.
// The front spans determine x, the side spans determine z. The figure
// keeps the same solid geometry throughout a quarter turn.
const layers = 192;
type Span = [number, number];
function sections(shape: Silhouette) {
  const tile = document.createElement("canvas");
  tile.width = layers * 2;
  tile.height = layers;
  const ctx = tile.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw Error("No mask surface");
  ctx.translate(layers, 0);
  ctx.scale(layers / 100, layers / 100);
  ctx.translate(-50, 0);
  ctx.fill(new Path2D(silhouettes[shape]), "evenodd");
  const alpha = ctx.getImageData(0, 0, tile.width, layers).data;
  return Array.from({ length: layers }, (_, y) => {
    const row: Span[] = [];
    let left = -1;
    for (let x = 0; x < tile.width; x++) {
      if (alpha[(y * tile.width + x) * 4 + 3] > 96) {
        if (left < 0) left = x;
      } else if (left >= 0) {
        row.push([(left + x) / 2 - layers, x - left]);
        left = -1;
      }
    }
    return row;
  });
}

export function mountProfile(canvas: HTMLCanvasElement, failed: () => void) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setClearColor(0, 0);
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-96, 96, 53, -53, 1, 420);
  camera.position.z = 200;
  const box = new T.BoxGeometry();
  const finish = new T.ShaderMaterial({
    vertexShader: `
      varying vec3 local;
      varying vec3 face;
      varying float lip;
      void main() {
        vec4 p = instanceMatrix * vec4(position,1.);
        local = p.xyz * ${(96 / layers).toFixed(6)};
        face = normal;
        lip = position.y + .5;
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 local;
      varying vec3 face;
      varying float lip;
      void main() {
        float a = abs(face.x);
        float x = mix(local.x,local.z,a)/48.;
        float y = local.y/48.;
        float z = mix(abs(local.z),abs(local.x),a)/48.;
        vec3 amber = vec3(.93,.65,.31);
        vec3 jade = vec3(.25,.68,.70);
        vec3 brass = mix(amber,jade,a);
        float sheen = x+.41*y+.08*sin(y*5.);
        float gleam = exp(-12.*pow(abs(sheen+.32),2.))+.66*exp(-48.*pow(abs(sheen-.64),2.));
        float rim = .16*smoothstep(.6,.95,lip)-.16*(1.-smoothstep(.0,.24,lip));
        vec3 color = brass*(.56+.31*z+.1*y+rim+.22*gleam)+vec3(.36,.35,.32)*gleam;
        gl_FragColor = vec4(color,1.);
      }`,
  });
  let body: T.InstancedMesh | undefined;
  let shapeKey = "";
  let yaw = 0;
  let goal = 0;
  let request = 0;
  let alive = true;
  function paint() {
    if (!alive || !body) return;
    body.rotation.y = Math.PI * yaw / 2;
    renderer.render(scene, camera);
  }
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!alive || !w || !h) return;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1, 1040 / w));
    renderer.setSize(w, h, false);
    camera.right = 53 * w / h;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    paint();
  }
  function snap() {
    cancelAnimationFrame(request);
    yaw = goal;
    paint();
  }
  function drag(value: number) {
    cancelAnimationFrame(request);
    yaw = T.MathUtils.clamp(value, 0, 1);
    paint();
  }
  function turn(value: number) {
    goal = value;
    if (document.hidden || Math.abs(goal - yaw) < 0.001) return snap();
    cancelAnimationFrame(request);
    const from = yaw;
    const start = performance.now();
    const duration = 180 + Math.abs(goal - from) * 645;
    function tick(now: number) {
      if (!alive) return;
      const t = T.MathUtils.smootherstep(now - start, 0, duration);
      yaw = T.MathUtils.lerp(from, goal, t);
      paint();
      if (t < 1) request = requestAnimationFrame(tick);
    }
    request = requestAnimationFrame(tick);
  }
  function set(front: Silhouette, side: Silhouette, value: number) {
    if (!alive) return;
    const next = front + "/" + side;
    if (next === shapeKey) return turn(value);
    shapeKey = next;
    const x = sections(front), z = sections(side);
    const count = x.reduce((n, row, i) => n + row.length * z[i].length, 0);
    if (body) {
      scene.remove(body);
      body.dispose();
    }
    body = new T.InstancedMesh(box, finish, count);
    body.scale.setScalar(96 / layers);
    body.frustumCulled = false;
    const m = new T.Matrix4();
    let at = 0;
    for (let i = 0; i < layers; i++)
      for (const [cx, w] of x[i])
        for (const [cz, d] of z[i])
          body.setMatrixAt(at++, m.makeScale(w, 0.98, d).setPosition(cx, (layers - 1) / 2 - i, cz));
    scene.add(body);
    goal = value;
    snap();
  }
  const observer = new ResizeObserver(size);
  function dispose() {
    if (!alive) return;
    alive = false;
    cancelAnimationFrame(request);
    observer.disconnect();
    document.removeEventListener("visibilitychange", snap);
    canvas.removeEventListener("webglcontextlost", lost);
    body?.dispose();
    finish.dispose();
    box.dispose();
    renderer.dispose();
    if (!canvas.isConnected) renderer.forceContextLoss();
  }
  function lost() {
    dispose();
    failed();
  }
  document.addEventListener("visibilitychange", snap);
  canvas.addEventListener("webglcontextlost", lost);
  observer.observe(canvas);
  size();
  return { set, drag, turn, dispose };
}
