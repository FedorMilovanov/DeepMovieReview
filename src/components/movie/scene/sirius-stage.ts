import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createLamp } from "./sirius-model";

// A still life, not a reconstruction. All geometry belongs to the illustration.
// Draw only when the pose or viewport changes. No perpetual render loop.
export function mountLamp(canvas: HTMLCanvasElement, onLost: () => void) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(31, 1, 0.1, 50);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const studio = pmrem.fromScene(room, 0.04, 0.1, 100, { size: 64 });
  scene.environment = studio.texture;
  scene.environmentIntensity = 0.95;
  room.dispose();
  pmrem.dispose();
  const rig = new THREE.Group();
  const lamp = createLamp(THREE);
  const box = new THREE.Box3().setFromObject(lamp);
  lamp.position.sub(box.getCenter(new THREE.Vector3()));
  rig.add(lamp);
  scene.add(rig);
  const key = (colour: number, strength: number, x: number, y: number, z: number) => {
    const source = new THREE.DirectionalLight(colour, strength);
    source.position.set(x, y, z);
    scene.add(source);
  };
  key(0xffdfae, 3.4, -4, 6, 3);
  key(0xb4d9fa, 2.8, 3, 4, -3);
  key(0xffba57, 4, -3, -1, -3);
  camera.position.z = 8.6;
  let frame = 0;
  let angle = -1.02,
    target = angle;
  let zoom = 0,
    targetZoom = 0;
  let previous = 0;
  const draw = () => {
    rig.rotation.set(0.26 - zoom * 0.24, angle, 0.36 * (1 - zoom), "ZXY");
    camera.zoom = 1 + 0.26 * zoom;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };
  function animate(now: number) {
    const dt = previous ? Math.min((now - previous) / 1000, 0.06) : 0.016;
    previous = now;
    const weight = 1 - Math.exp(-dt * 9);
    angle += (target - angle) * weight;
    zoom += (targetZoom - zoom) * weight;
    if (Math.abs(angle - target) + Math.abs(zoom - targetZoom) > 0.003) {
      frame = requestAnimationFrame(animate);
    } else {
      angle = target;
      zoom = targetZoom;
      previous = frame = 0;
    }
    draw();
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65, 1300 / Math.max(w, h)));
    renderer.setSize(w, h, false);
    draw();
  }
  canvas.addEventListener("webglcontextlost", onLost);
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  return {
    pose(degrees: number, close: boolean, immediate: boolean) {
      const radians = (-degrees * Math.PI) / 180;
      target = radians + 2 * Math.PI * Math.round((angle - radians) / (Math.PI * 2));
      targetZoom = close ? 1 : 0;
      if (immediate) {
        cancelAnimationFrame(frame);
        frame = previous = 0;
        angle = target;
        zoom = targetZoom;
        draw();
      } else if (!frame) frame = requestAnimationFrame(animate);
    },
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      const mats = new Set<THREE.Material>();
      const maps = new Set<THREE.Texture>();
      rig.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          for (const mat of [object.material].flat()) mats.add(mat);
        }
      });
      for (const mat of mats) {
        for (const item of Object.values(mat)) if (item instanceof THREE.Texture) maps.add(item);
        mat.dispose();
      }
      for (const tex of maps) tex.dispose();
      studio.dispose();
      renderer.dispose();
    },
  };
}
