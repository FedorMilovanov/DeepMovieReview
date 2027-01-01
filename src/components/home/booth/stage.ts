import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createLamp } from "@/components/movie/scene/sirius-model";
import { makeCamera } from "./camera";
import { makeSlate } from "./slate";
import type { BoothFilm, Prop } from "./types";

type Model = { root: T.Group; focus: (t: number) => void };

/** A single optical bench. Pose changes, resizing and pointer input are the
 * only clocks. The lamp in the glass is the actual scene-one model, rendered
 * once from a second viewpoint, never a request to the film stills service. */
export function mountBooth(canvas: HTMLCanvasElement, film: BoothFilm, onLost: () => void) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    // A settled pose has no animation loop. Keep its whole frame available
    // as scrolling exposes previously clipped tiles of the canvas.
    preserveDrawingBuffer: true,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const scene = new T.Scene();
  const eye = new T.PerspectiveCamera(31, 1, 0.1, 60);
  const pmrem = new T.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04, 0.1, 100, { size: 64 });
  room.dispose();
  pmrem.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.83;
  function light(color: number, strength: number, x: number, y: number, z: number) {
    const source = new T.DirectionalLight(color, strength);
    source.position.set(x, y, z);
    scene.add(source);
    return source;
  }
  const keyLight = light(0xffe6c6, 3.2, -4, 6, 3);
  light(0x9bcaff, 3.2, -3, 1, -3);
  const rimLight = light(0xffaf5a, 5, 3, 5, -4);
  // Keep the practical lamp and slate under their tungsten lights. The
  // camera's satin metals need a neutral soft key and a cool edge light.
  function lightSubject(subject: Prop) {
    const silver = subject === "camera";
    keyLight.color.setHex(silver ? 0xfff6e8 : 0xffe6c6);
    rimLight.color.setHex(silver ? 0xd7e9ff : 0xffaf5a);
    rimLight.intensity = silver ? 3.4 : 5;
  }
  const camera = makeCamera();
  const group = new T.Group();
  scene.add(group);
  const models = new Map<Prop, Model>();
  function model(kind: Prop) {
    const existing = models.get(kind);
    if (existing) return existing;
    const built: Model =
      kind === "camera"
        ? camera
        : kind === "slate"
          ? makeSlate(film)
          : { root: createLamp(T), focus: () => {} };
    const bounds = new T.Box3().setFromObject(built.root, true);
    built.root.position.sub(bounds.getCenter(new T.Vector3()));
    const mount = new T.Group();
    mount.add(built.root);
    mount.scale.setScalar(3.9 / Math.max(...bounds.getSize(new T.Vector3()).toArray()));
    group.add(mount);
    const value = { root: mount, focus: built.focus };
    models.set(kind, value);
    return value;
  }
  model("camera");
  let glass: T.Mesh<T.CircleGeometry, T.MeshBasicMaterial> | undefined;
  let reflection: T.WebGLRenderTarget | undefined;
  const center = new T.Vector3();
  function lookThrough() {
    if (glass) return;
    const lamp = model("lamp");
    models.forEach(({ root }, k) => {
      root.visible = k === "lamp";
    });
    lamp.root.rotation.set(0.18, -1, 0.3, "ZXY");
    const inset = new T.PerspectiveCamera(32, 1, 0.1, 45);
    inset.position.z = 10.1;
    reflection = new T.WebGLRenderTarget(384, 384, { samples: 2 });
    renderer.setRenderTarget(reflection);
    renderer.setClearColor(0x102336, 0);
    lightSubject("lamp");
    renderer.render(scene, inset);
    renderer.setClearColor(0, 0);
    renderer.setRenderTarget(null);
    const material = new T.MeshBasicMaterial({
      map: reflection.texture,
      transparent: true,
      depthWrite: false,
      opacity: 0,
    });
    glass = new T.Mesh(new T.CircleGeometry(0.604, 80), material);
    glass.position.z = 0.01;
    camera.lens.add(glass);
  }

  let focus = 0,
    yaw = 0,
    goal = 0,
    spin = 0,
    enter = 0;
  let selected: Prop = "camera";
  let frame = 0,
    before = 0;
  function draw() {
    const item = model(selected);
    if (selected === "camera" && focus > 0) lookThrough();
    models.forEach(({ root }, key) => {
      root.visible = key === selected;
    });
    item.focus(focus);
    if (selected === "slate") item.root.position.y = 0.53 * focus;
    if (glass) glass.material.opacity = 0.97 * Math.min(1, focus * 1.9);
    const cam = selected === "camera";
    const lamp = selected === "lamp";
    const pitch = cam ? 0.13 * (1 - focus) : lamp ? 0.29 - 0.26 * focus : 0.07;
    const pan = cam ? -0.83 + 0.81 * focus : lamp ? -0.56 - focus : -0.29 + 0.16 * focus;
    const roll = cam ? -0.045 * (1 - focus) : lamp ? 0.33 * (1 - focus) : 0.06;
    item.root.rotation.set(pitch, pan + yaw + enter * 0.52, roll, "ZXY");
    const narrow = Math.min(1, eye.aspect / 1.26);
    const distance = (cam ? 8.15 : lamp ? 9.7 - 1.6 * focus : 8.15) / narrow;
    eye.position.set(0, 0, distance + Math.abs(enter) * 1.5);
    if (cam && focus > 0) {
      // Dolly onto the physical glass, even if the barrel has moved.
      camera.lens.getWorldPosition(center);
      const mix = focus * focus * (3 - 2 * focus);
      eye.position.lerp(center.setZ(center.z + 3.35 / narrow), mix);
    }
    lightSubject(selected);
    renderer.render(scene, eye);
  }
  function tick(now: number) {
    const dt = before ? Math.max(0, (now - before) / 1000) : 0.016;
    before = now;
    focus += (goal - focus) * (1 - Math.exp(-dt * (selected === "slate" && goal ? 26 : 8)));
    yaw += (spin - yaw) * (1 - Math.exp(-dt * 15));
    enter *= Math.exp(-dt * 9);
    if (Math.abs(goal - focus) + Math.abs(yaw - spin) + Math.abs(enter) < 0.002) {
      focus = goal;
      yaw = spin;
      enter = before = frame = 0;
      canvas.dataset.settled = "true";
    } else frame = requestAnimationFrame(tick);
    draw();
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    eye.aspect = w / h;
    eye.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8, 1300 / Math.max(w, h)));
    renderer.setSize(w, h, false);
    draw();
  }
  canvas.addEventListener("webglcontextlost", onLost);
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  return {
    pose(prop: Prop, close: boolean, angle = 0, immediate = false) {
      if (prop !== selected) {
        enter = 1;
        yaw = 0;
        focus = 0;
        selected = prop;
      }
      goal = Number(close);
      spin = angle;
      if (immediate) {
        cancelAnimationFrame(frame);
        before = frame = enter = 0;
        focus = goal;
        yaw = spin;
        draw();
        canvas.dataset.settled = "true";
      } else if (!frame) {
        canvas.dataset.settled = "false";
        frame = requestAnimationFrame(tick);
      }
    },
    dispose() {
      cancelAnimationFrame(frame);
      canvas.removeEventListener("webglcontextlost", onLost);
      observer.disconnect();
      const materials = new Set<T.Material>();
      const maps = new Set<T.Texture>();
      group.traverse((object) => {
        if (object instanceof T.InstancedMesh) object.dispose();
        if (object instanceof T.Mesh || object instanceof T.Line || object instanceof T.Sprite) {
          if (!(object instanceof T.Sprite)) object.geometry.dispose();
          for (const mat of [object.material].flat()) materials.add(mat);
        }
      });
      materials.forEach((mat) => {
        for (const value of Object.values(mat)) if (value instanceof T.Texture) maps.add(value);
        mat.dispose();
      });
      maps.forEach((map) => map.dispose());
      reflection?.dispose();
      environment.dispose();
      renderer.dispose();
      // React replaces the canvas on film or quality changes. Retire that
      // context now, without invalidating a connected canvas on effect replay.
      if (!canvas.isConnected) renderer.forceContextLoss();
    },
  };
}
