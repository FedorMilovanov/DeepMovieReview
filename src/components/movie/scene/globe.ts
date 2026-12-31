import * as THREE from "three";

// Suva, Fiji, rounded to the nearest hundredth of a degree.
// GeoNames 2198148, https://www.geonames.org/2198148/suva.html (CC BY 4.0).
const suva = [178.43, -18.14] as const;
const rad = Math.PI / 180;

// Equirectangular plate. All the ornament is generated locally. The decorative
// hatching describes the printed paper, not bathymetry or a route to the island.
function engrave(size: number) {
  const plate = document.createElement("canvas");
  plate.width = size;
  plate.height = size / 2;
  const c = plate.getContext("2d", { willReadFrequently: true })!;
  const unit = size / 360;
  c.scale(unit, unit);
  c.fillStyle = "#206265";
  c.fillRect(0, 0, 360, 180);
  let seed = 81359;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  const bytes = atob(shoreline);
  let offset = 0;
  function delta() {
    let v = 0,
      shift = 0,
      b: number;
    do {
      b = bytes.charCodeAt(offset++);
      v |= (b & 127) << shift;
      shift += 7;
    } while (b & 128);
    return (v >>> 1) ^ -(v & 1);
  }
  const shores = new Path2D();
  while (offset < bytes.length) {
    const n = delta();
    let x = 0,
      y = 0;
    for (let i = 0; i < n; ++i) {
      x += delta();
      y += delta();
      if (i === 0) shores.moveTo(x / 24, y / 24);
      else shores.lineTo(x / 24, y / 24);
    }
    shores.closePath();
  }
  c.lineJoin = "bevel";
  c.lineCap = "round";
  const border = (width: number, colour: string) => {
    c.strokeStyle = colour;
    c.lineWidth = width;
    c.stroke(shores);
  };
  // Fine wavelets and receding parallel strands around each coastline.
  c.beginPath();
  for (let j = 0; j < 380; ++j) {
    const y = j * 0.48;
    c.moveTo(0, y);
    for (let i = 0; i < 360; i += 4) {
      c.bezierCurveTo(i + 1, y - 0.18, i + 3, y + 0.18, i + 4, y);
    }
  }
  c.strokeStyle = "#093d41";
  c.lineWidth = 0.09;
  c.stroke();
  border(2.36, "#78a18d");
  border(1.86, "#215558");
  border(0.87, "#142d27");
  // Print a single small tile rather than clipping thousands of individual
  // strokes against all 443 island and continent outlines every time.
  const tile = document.createElement("canvas");
  tile.width = tile.height = 192;
  const h = tile.getContext("2d", { willReadFrequently: true })!;
  h.fillStyle = "#d8b978";
  h.fillRect(0, 0, 192, 192);
  for (const direction of [-1, 1]) {
    h.beginPath();
    for (let j = -192; j <= 384; j += 3) {
      h.moveTo(0, j);
      h.lineTo(192, j + direction * 192);
    }
    h.strokeStyle = direction > 0 ? "#70461e7d" : "#58331950";
    h.lineWidth = 0.6;
    h.stroke();
  }
  h.beginPath();
  for (let i = 0; i < 80; ++i) {
    const x = rand() * 192,
      y = rand() * 192;
    for (let j = 0; j < 5; j++) {
      const px = x + j * 1.6;
      const py = y + 2 * Math.sin(x / 12 + j * 0.4) + rand();
      h.moveTo(px, py);
      h.lineTo(px + 2.4, py - 3.5 * rand());
    }
  }
  h.strokeStyle = "#60371e88";
  h.lineWidth = 0.85;
  h.stroke();
  const pattern = c.createPattern(tile, "repeat")!;
  pattern.setTransform(new DOMMatrix().scale(1 / 7));
  c.fillStyle = pattern;
  c.fill(shores, "evenodd");
  border(0.28, "#ffe4a0");
  for (let d = 0; d < 360; d += 15) {
    c.beginPath();
    c.moveTo(d, 0);
    c.lineTo(d, 180);
    if (d < 180) {
      c.moveTo(0, d);
      c.lineTo(360, d);
    }
    c.lineWidth = d % 30 ? 0.105 : 0.148;
    c.strokeStyle = d % 30 ? "#e4d59c88" : "#ffda8bcb";
    c.stroke();
  }
  c.fillStyle = "#f3ce88";
  c.fillRect(0, 89.84, 360, 0.32);
  for (let i = 0; i < 360; ++i) {
    const h = i % 5 ? 0.47 : 1.22;
    c.fillRect(i - 0.075, 90 - h / 2, 0.15, h);
  }
  for (const d of [23.44, -23.44, 66.56, -66.56]) {
    c.beginPath();
    c.setLineDash([0.48, 0.33]);
    c.moveTo(0, 90 - d);
    c.lineTo(360, 90 - d);
    c.lineWidth = 0.125;
    c.strokeStyle = "#f6d9919a";
    c.stroke();
  }
  c.setLineDash([]);
  function title(text: string, longitude: number, latitude: number, h: number, ocean = false) {
    c.save();
    c.scale(1 / unit, 1 / unit);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = (ocean ? "italic " : "bold ") + h * unit + 'px Georgia, "Times New Roman", serif';
    c.fillStyle = ocean ? "#e1ddabca" : "#372412e0";
    for (const wrap of [-360, 0, 360]) {
      c.fillText(text, (longitude + 180 + wrap) * unit, (90 - latitude) * unit);
    }
    c.restore();
  }
  title("А В С Т Р А Л И Я", 134, -24.8, 2.55);
  title("А З И Я", 106, 52, 4.7);
  title("А Ф Р И К А", 18, 12, 3.8);
  title("А М Е Р И К А", -103, 44, 3.1);
  title("Т И Х И Й", -169, 16.8, 3.3, true);
  title("О К Е А Н", -169, 10.1, 3.3, true);
  title("ИНДИЙСКИЙ ОКЕАН", 80, -23, 3.3, true);
  title("АТЛАНТИКА", -35, 18, 3.4, true);
  title("НОВАЯ ЗЕЛАНДИЯ", 164, -48, 1.9, true);
  title("ЯПОНИЯ", 149, 36, 1.7, true);
  title("КОРАЛЛОВОЕ МОРЕ", 158, -17.5, 1.28, true);
  // A deterministic fibre pattern, rendered once. This stays on the globe as it turns.
  const pixels = c.getImageData(0, 0, size, size / 2);
  const a = pixels.data;
  for (let y = 0; y < size / 2; ++y) {
    let scratch = 0;
    for (let x = 0; x < size; ++x) {
      scratch = scratch * 0.81 + (rand() - 0.5) * 9;
      const t = (rand() - 0.5) * 39 + scratch;
      const i = (x + y * size) * 4;
      a[i] += t;
      a[i + 1] += t;
      a[i + 2] += t * 0.83;
    }
  }
  c.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(plate);
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = 3;
  return texture;
}

// Small physical marker with a label that stays upright as the sphere moves.
function plaque() {
  const label = document.createElement("canvas");
  label.width = 512;
  label.height = 140;
  const c = label.getContext("2d")!;
  c.shadowBlur = 12;
  c.shadowColor = "#01171c";
  c.shadowOffsetY = 3;
  c.strokeStyle = "#ffe4a8";
  c.lineWidth = 3.5;
  c.beginPath();
  c.moveTo(5, 119);
  c.lineTo(89, 84);
  c.lineTo(133, 84);
  c.stroke();
  c.textAlign = "left";
  c.fillStyle = "#ffedc5";
  c.font = 'bold 77px Georgia, "Times New Roman", serif';
  c.lineWidth = 8;
  c.strokeStyle = "#05262c91";
  c.strokeText("ФИДЖИ", 153, 101);
  c.fillText("ФИДЖИ", 153, 101);
  const texture = new THREE.CanvasTexture(label);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const vertex = `
varying vec3 vNormal, vPoint;
void main(){
  vNormal=normalize(normalMatrix*normal);
  vPoint=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;

// Light across the printed sphere, bright rim and a soft reflection of a high window.
const surface = `
uniform sampler2D chart;
varying vec3 vNormal, vPoint;
void main(){
  vec3 p=normalize(vPoint), n=normalize(vNormal);
  vec2 st=vec2(atan(p.x,p.z)/6.28318530718+.5,asin(clamp(p.y,-1.,1.))/3.14159265359+.5);
  vec2 dx=dFdx(st),dy=dFdy(st);
  dx.x-=floor(dx.x+.5); dy.x-=floor(dy.x+.5);
  vec3 base=textureGrad(chart,st,dx,dy).rgb;
  float day=dot(n,normalize(vec3(-.72,.81,.56)));
  float light=pow(clamp(.52+.53*day,0.,1.),1.32);
  float edge=pow(1.-clamp(n.z,0.,1.),3.);
  vec3 result=base*(vec3(.09,.17,.22)+light*vec3(1.14,1.00,.87));
  result+=vec3(.035,.105,.11)*max(0.,n.x-.1);
  float spec=max(0.,dot(n,normalize(vec3(-.46,.51,1.0))));
  result+=vec3(.9,.89,.69)*(.138*pow(spec,14.)+.14*pow(spec,70.));
  result+=edge*mix(vec3(.21,.57,.60),vec3(.95,.83,.50),smoothstep(-.7,.6,day));
  gl_FragColor=vec4(result,1.);
}`;

const brass = `
varying vec3 vNormal, vPoint;
uniform float dial;
void main(){
  vec3 n=normalize(vNormal);
  vec3 r=reflect(vec3(0.,0.,-1.),n);
  float band=dot(r,vec3(-.61,.64,.41));
  float a=atan(vPoint.y,vPoint.x);
  float d=length(vPoint.xy);
  float k=sin(a*5.+.56)+.6*cos(a*3.);
  float light=.25+.45*max(0.,band)+.25*n.y-.2*n.x
    +.45*exp(-48.*pow(abs(band-.55),2.))+.55*exp(-112.*pow(abs(band+.25),2.));
  if(dial>.5){
    light=.53+.32*k+.15*sin(d*220.);
    float deg=abs(a*57.29578);
    float mark=step(.73,cos(deg*3.14159265))*step(d,1.070);
    mark=max(mark,step(.975,cos(deg*.62831853))*step(d,1.088));
    light-=mark*.62;
  }
  vec3 metal=mix(vec3(.15,.077,.037),vec3(.91,.67,.316),smoothstep(-.2,.73,light));
  metal+=vec3(.44,.55,.68)*smoothstep(.72,1.21,light);
  metal+=vec3(.1,.18,.21)*pow(1.-max(0.,n.z),3.);
  gl_FragColor=vec4(metal,1.);
}`;

export function mountGlobe(canvas: HTMLCanvasElement, onLost: () => void) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
  camera.position.z = 5;
  const axis = new THREE.Group();
  scene.add(axis);
  const map = engrave(canvas.clientWidth < 500 ? 1280 : 2048);
  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(1, 96, 64),
    new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: surface,
      uniforms: { chart: { value: map } },
    }),
  );
  axis.add(globe);

  const metal = (dial: number) =>
    new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: brass,
      side: THREE.DoubleSide,
      uniforms: { dial: { value: dial } },
    });
  const gilt = metal(0),
    ruler = metal(1);
  const bow = new THREE.Group();
  bow.rotation.y = 0.32;
  axis.add(bow);
  const rim = new THREE.Mesh(new THREE.RingGeometry(1.036, 1.102, 156, 1, Math.PI / 2, Math.PI), ruler);
  bow.add(rim);
  for (const r of [1.035, 1.102]) {
    const trim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0085, 8, 156, Math.PI), gilt);
    trim.rotation.z = Math.PI / 2;
    bow.add(trim);
  }
  const spindle = [
    [0.002, 0.986],
    [0.104, 0.99],
    [0.107, 0.997],
    [0.104, 1.003],
    [0.083, 1.01],
    [0.084, 1.022],
    [0.058, 1.03],
    [0.046, 1.036],
    [0.04, 1.085],
    [0.056, 1.09],
    [0.053, 1.102],
    [0.032, 1.112],
    [0.031, 1.125],
    [0.047, 1.134],
    [0.046, 1.15],
    [0.031, 1.157],
    [0.028, 1.169],
    [0.005, 1.177],
    [0, 1.178],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  for (const sign of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.LatheGeometry(spindle, 32), gilt);
    if (sign < 0) cap.rotation.z = Math.PI;
    axis.add(cap);
  }

  const position = new THREE.Vector3(
    Math.sin(suva[0] * rad) * Math.cos(suva[1] * rad),
    Math.sin(suva[1] * rad),
    Math.cos(suva[0] * rad) * Math.cos(suva[1] * rad),
  );
  const tag = plaque();
  const name = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tag, transparent: true, depthTest: false, depthWrite: false }),
  );
  name.renderOrder = 5;
  scene.add(name);
  const beacon = new THREE.Group();
  for (const [r1, r2, colour] of [
    [0, 0.35, 0xffe6a3],
    [0.35, 0.59, 0xad4222],
    [0.59, 0.73, 0xffedb9],
    [0.95, 1, 0xffd480],
  ]) {
    beacon.add(
      new THREE.Mesh(new THREE.RingGeometry(r1, r2, 48), new THREE.MeshBasicMaterial({ color: colour })),
    );
  }
  scene.add(beacon);

  let width = 0,
    height = 0,
    radius = 0,
    raf = 0,
    prior = 0;
  let lon = 145,
    lat = -5,
    zoom = 1;
  let goalLon = lon,
    goalLat = lat,
    goalZoom = zoom;
  const home = new THREE.Vector3();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  function draw() {
    if (!width || !height) return;
    axis.rotation.set(lat * rad, 0, -0.315, "ZXY");
    globe.rotation.y = -lon * rad;
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
    home.copy(position).applyQuaternion(globe.quaternion).applyQuaternion(axis.quaternion);
    name.visible = beacon.visible = home.z > 0.04;
    const px = 1 / (radius * zoom);
    const dot = Math.min(13, Math.max(8, radius * 0.048));
    beacon.position.set(home.x, home.y, 1.3);
    beacon.scale.setScalar(dot * px);
    const available = width / 2 - home.x / px - dot - 4;
    const w = Math.min(148, Math.max(100, radius * 0.57), Math.max(80, available));
    name.scale.set(w * px, (w * px * 140) / 512, 1);
    name.position.set(home.x + (0.49 * w + dot) * px, home.y + 0.096 * w * px, 1.4);
    name.visible = beacon.visible && available >= 80;
    renderer.render(scene, camera);
  }
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    radius = Math.min(width, height) * 0.414;
    camera.left = -width / (2 * radius);
    camera.right = -camera.left;
    camera.top = height / (2 * radius);
    camera.bottom = -camera.top;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75, 1350 / Math.max(width, height)));
    renderer.setSize(width, height, false);
    draw();
  }
  function animate(now: number) {
    const dt = prior ? Math.min((now - prior) / 1000, 0.08) : 0.016;
    prior = now;
    const t = reduced.matches ? 1 : 1 - Math.exp(-7 * dt);
    lon += (goalLon - lon) * t;
    lat += (goalLat - lat) * t;
    zoom += (goalZoom - zoom) * t;
    if (Math.abs(goalLon - lon) + Math.abs(goalLat - lat) + 50 * Math.abs(goalZoom - zoom) < 0.04) {
      lon = goalLon;
      lat = goalLat;
      zoom = goalZoom;
      prior = raf = 0;
    } else raf = requestAnimationFrame(animate);
    draw();
  }
  function schedule() {
    if (!raf) raf = requestAnimationFrame(animate);
  }
  let drag: { id: number; x: number; y: number; start: number; tilt: number } | undefined;
  const touchAction = canvas.style.touchAction;
  canvas.style.touchAction = "pan-y pinch-zoom";
  function down(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0 || !radius) return;
    canvas.setPointerCapture(e.pointerId);
    goalLon = lon;
    goalLat = lat;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, start: lon, tilt: lat };
  }
  function move(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return;
    goalLon = drag.start - ((e.clientX - drag.x) * 72) / radius;
    if (e.pointerType !== "touch")
      goalLat = Math.max(-48, Math.min(48, drag.tilt + ((e.clientY - drag.y) * 45) / radius));
    lon = goalLon;
    lat = goalLat;
    schedule();
  }
  function up(e: PointerEvent) {
    if (drag?.id === e.pointerId) drag = undefined;
  }
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("lostpointercapture", up);
  canvas.addEventListener("webglcontextlost", onLost);
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  return {
    focus(index: number, immediate = false) {
      const target = index === 1 ? suva[0] : index === 2 ? 214 : 145;
      goalLon = target + 360 * Math.round((lon - target) / 360);
      goalLat = index === 1 ? suva[1] : index === 2 ? -7 : -5;
      goalZoom = index === 1 ? 1.36 : index === 2 ? 0.91 : 1;
      if (immediate) {
        lon = goalLon;
        lat = goalLat;
        zoom = goalZoom;
        draw();
        return;
      }
      schedule();
    },
    dispose() {
      cancelAnimationFrame(raf);
      observer.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("lostpointercapture", up);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.style.touchAction = touchAction;
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
          obj.geometry.dispose();
          obj.material.dispose();
        }
      });
      tag.dispose();
      map.dispose();
      renderer.dispose();
    },
  };
}

/*!
 Shoreline from Natural Earth (public domain) via world-atlas@2.0.2, land-50m.
 Closed rings are simplified to 0.235° (0.12° in the western Pacific) and delta
 encoded at 24 steps per degree. No network request or map library at runtime.

 Copyright 2013-2019 Michael Bostock

 Permission to use, copy, modify, and/or distribute this software for any purpose
 with or without fee is hereby granted, provided that the above copyright notice
 and this permission notice appear in all copies.

 THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
 REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
 FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
 INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
 OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
 TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
 THIS SOFTWARE.
*/
const shoreline =
  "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";
