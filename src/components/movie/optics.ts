import type { Edition } from "@/data/movie/project";

type Kind = Edition["stops"][number]["object"];
export type Splice = { edge: keyof typeof marks; previous: HTMLCanvasElement; reverse: boolean };
type Frame = HTMLImageElement | HTMLCanvasElement;
type Light = CanvasRenderingContext2D;

const tau = Math.PI * 2;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function smooth(a: number, b: number, x: number) {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
}

// Positions on the 896 × 590 renders, in reading order. Going back runs the
// very same exposure in reverse. The cut to an empty seat is intentionally dry.
const marks = {
  lamp: [441, 393, 448, 405, 710],
  rain: [450, 356, 448, 292, 790],
  globe: [450, 290, 319, 140, 590],
  kitchen: [601, 301, 454, 293, 780],
  theatre: [448, 290, 229, 430, 635],
  projector: [352, 431, 518, 195, 720],
  seat: [308, 404, 420, 210, 535],
  mirror: [445, 144, 411, 279, 620],
} as const;

function bloom(c: Light, x: number, y: number, rx: number, ry: number, colour: string, power: number) {
  c.save();
  c.globalAlpha *= power;
  c.translate(x, y);
  c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, colour);
  g.addColorStop(0.24, colour + "8e");
  g.addColorStop(0.58, colour + "31");
  g.addColorStop(1, colour + "00");
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

function aperture(c: Light, x: number, y: number, r: number, angle: number) {
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = angle + (i * tau) / 8;
    c.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
  }
  c.closePath();
}

function glass(c: Light, x: number, y: number, t: number, k: number) {
  // The aperture vanishes inside the lens before the horizon opens.
  const radius = 44 + 775 * Math.pow(Math.abs(2 * t - 1), 2.6);
  const angle = 0.85 * t;
  c.save();
  c.globalAlpha = k;
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8 + angle;
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.translate(radius, 0);
    c.rotate(tau / 16);
    const grad = c.createLinearGradient(0, 0, 210, 0);
    grad.addColorStop(0, "#25353a");
    grad.addColorStop(0.75, "#101a20");
    grad.addColorStop(1, "#081015");
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, 950);
    c.lineTo(850, 850);
    c.closePath();
    c.fillStyle = grad;
    c.fill();
    c.strokeStyle = "#bdb79277";
    c.lineWidth = 1.5;
    c.stroke();
    c.restore();
  }
  aperture(c, x, y, radius, angle);
  c.strokeStyle = "#ffdda5";
  c.lineWidth = 2;
  c.stroke();
  // Feather the outside of the shutter into the surrounding darkness.
  c.translate(448, 295);
  c.scale(448, 295);
  c.globalCompositeOperation = "destination-out";
  const falloff = c.createRadialGradient(0, 0, 0.54, 0, 0, 1.02);
  falloff.addColorStop(0, "transparent");
  falloff.addColorStop(1, "#000");
  c.fillStyle = falloff;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

function ripple(c: Light, x: number, y: number, t: number, cold: boolean) {
  for (let i = 0; i < 9; i++) {
    const r = 30 + 340 * t - i * 13;
    if (r <= 0) continue;
    c.beginPath();
    c.ellipse(x, y, r, r * (cold ? mix(0.59, 1, t) : mix(1, 0.4, t)), 0, 0, tau);
    c.strokeStyle = cold ? "#b3edff" : "#f8d298";
    c.globalAlpha = Math.sin(t * Math.PI) ** 2 * 0.6 * (1 - i / 9);
    c.lineWidth = i === 0 ? 2.8 : 1;
    c.stroke();
  }
}

// The only photographed material in the reader belongs to the evidence
// viewer. The optical printer uses two unmodified renders of our own models.
export function expose(c: Light, edge: keyof typeof marks, a: Frame, b: Frame, t: number) {
  const [ax, ay, bx, by] = marks[edge];
  const s = smooth(0.14, 0.86, t);
  const x = mix(ax, bx, s),
    y = mix(ay, by, s);
  const energy = Math.sin(Math.PI * t) ** 2;
  const cold = edge === "lamp" || edge === "rain" || edge === "mirror";
  const tint = cold ? "#8bdcee" : "#ffc37c";
  c.save();
  c.clearRect(0, 0, 896, 590);
  const shutter = edge === "kitchen";
  if (shutter) {
    c.save();
    aperture(c, x, y, 44 + 775 * Math.pow(Math.abs(2 * t - 1), 2.6), 0.85 * t);
    c.clip();
    c.drawImage(t < 0.5 ? a : b, 0, 0, 896, 590);
    c.restore();
    glass(c, x, y, t, smooth(0, 0.27, t) * (1 - smooth(0.73, 1, t)));
  } else {
    const dissolve = smooth(0.28, 0.65, t);
    c.globalAlpha = 1 - dissolve;
    c.drawImage(a, 0, 0, 896, 590);
    c.globalAlpha = dissolve;
    c.drawImage(b, 0, 0, 896, 590);
  }
  c.globalCompositeOperation = "lighter";
  c.globalAlpha = energy;
  bloom(c, x, y, 255, 190, tint, 0.45);
  if (edge === "rain" || edge === "globe") {
    c.save();
    ripple(c, x, y, t, edge === "rain");
    c.restore();
    c.globalAlpha = energy;
  }
  if (edge === "lamp") {
    bloom(c, x, y - 134, 60 + 60 * (1 - s), 290, "#c4f4ff", 0.7);
    for (let i = 1; i < 72; i++) {
      const drop = ((i * 67) % 79) / 79;
      c.globalAlpha = energy * (0.1 + drop * 0.52);
      c.fillStyle = "#adeaff";
      c.fillRect(x + Math.sin(i * 54) * 76, 28 + ((i * 389 + t * 390) % 355), 1.5, drop * 25);
    }
    c.globalAlpha = energy;
  }
  if (edge === "theatre" || edge === "projector") {
    const ray = c.createLinearGradient(x, 0, x + (edge === "theatre" ? -312 : 340), 0);
    ray.addColorStop(0, "#ffdf9caa");
    ray.addColorStop(1, "#ffdb9300");
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(edge === "theatre" ? 0 : 896, y - 192);
    c.lineTo(edge === "theatre" ? 0 : 896, y + 40);
    c.fillStyle = ray;
    c.fill();
  }
  if (edge === "seat" || edge === "mirror") {
    // A diagonal specular reflection crosses brass, then the curved TV glass.
    const bx = 25 + 806 * t;
    c.save();
    c.translate(bx, 295);
    c.rotate(0.27);
    bloom(c, 0, 0, 46, 285, tint, 0.55);
    bloom(c, 36, 0, 4, 220, "#fff4d8", 0.72);
    c.restore();
  }
  bloom(c, x, y, 62, 54, "#fff4d8", 0.95);
  bloom(c, x, y, Math.min(255, x, 896 - x), 5, tint, 0.85);
  for (let i = 0; i < 38; i++) {
    const depth = ((i * 37) % 43) / 43;
    const px = x + Math.sin(i * 437) * depth * 205;
    const py = y + Math.cos(i * 13.7) * depth * 150 - t * 52;
    c.fillStyle = tint;
    c.globalAlpha = energy * (1 - depth) * 0.8;
    c.beginPath();
    c.arc(px, py, 0.55 + depth * 2.7, 0, tau);
    c.fill();
  }
  c.restore();
}

function rainPrint(image: Frame): Frame {
  const copy = document.createElement("canvas");
  copy.width = 896;
  copy.height = 590;
  const c = copy.getContext("2d");
  if (!c) return image;
  c.drawImage(image, 0, 0, 896, 590);
  c.globalCompositeOperation = "destination-in";
  c.translate(448, 295);
  c.scale(448, 295);
  const mask = c.createRadialGradient(0, 0, 0.4, 0, 0, 1);
  mask.addColorStop(0, "black");
  mask.addColorStop(1, "transparent");
  c.fillStyle = mask;
  c.fillRect(-1, -1, 2, 2);
  return copy;
}

// Capture the loaded poster before React retires the stage. Re-requesting the
// old URL here can briefly flash the next shot on slow or offline devices.
export function takeFrame(heading: HTMLElement | null, edge: Kind, reverse: boolean): Splice | null {
  if (edge === "vessel" || edge === "television" || document.hidden) return null;
  const image = heading
    ?.closest('.hall[data-motion="true"]')
    ?.querySelector<HTMLImageElement>(".volume .print");
  if (!image?.complete || !image.naturalWidth) return null;
  const previous = document.createElement("canvas");
  previous.width = 896;
  previous.height = 590;
  const c = previous.getContext("2d");
  if (!c) return null;
  c.drawImage(image, 0, 0, 896, 590);
  return { edge, previous, reverse };
}

// Decode, GPU retirement and the first paint have different clocks. A delayed
// first paint must still start at zero. Catch up after a missed frame without
// jumping across the whole iris. Fall back directly on a severely stalled tab.
export function exposureClock(duration: number) {
  let start: number | undefined;
  let progress = 0;
  return (time: number) => {
    start ??= time;
    const elapsed = (time - start) / duration;
    if (elapsed >= 1.6) return 1;
    progress = Math.min(1, progress + 0.25, Math.max(progress, elapsed));
    return progress;
  };
}

export function playSplice(print: HTMLImageElement, splice: Splice) {
  const { edge, previous, reverse } = splice;
  const stage = print.closest(".volume");
  if (!stage || document.hidden) return null;
  const duration = marks[edge][4];
  const frame = document.createElement("canvas");
  const ctx = frame.getContext("2d");
  if (!ctx) return null;
  frame.className = "exposureLight";
  frame.setAttribute("aria-hidden", "true");
  frame.dataset.edge = edge;
  frame.dataset.reverse = String(reverse);
  const width = Math.min(896, Math.ceil(stage.clientWidth * (window.devicePixelRatio || 1)));
  if (!width) return null;
  frame.width = width;
  frame.height = Math.round((width * 590) / 896);
  ctx.scale(width / 896, frame.height / 590);
  let frameId = 0,
    ended = false;
  const events = ["pointerdown", "keydown", "resize", "pagehide"] as const;
  let release: () => void;
  const done = new Promise<void>((resolve) => {
    release = resolve;
  });
  function finish() {
    if (ended) return;
    ended = true;
    clearTimeout(decodeDeadline);
    cancelAnimationFrame(frameId);
    frame.remove();
    for (const event of events) window.removeEventListener(event, finish, true);
    document.removeEventListener("visibilitychange", finish);
    release();
  }
  const decodeDeadline = window.setTimeout(finish, 1000);
  for (const event of events) window.addEventListener(event, finish, true);
  document.addEventListener("visibilitychange", finish);
  const old = (edge === "rain" && !reverse) || (edge === "lamp" && reverse) ? rainPrint(previous) : previous;
  function show(c: Light, a: Frame, b: Frame) {
    const progress = exposureClock(duration);
    function draw(time: number) {
      if (ended) return;
      const t = progress(time);
      if (t >= 1) {
        finish();
        return;
      }
      expose(c, edge, a, b, reverse ? 1 - t : t);
      frameId = requestAnimationFrame(draw);
    }
    frameId = requestAnimationFrame(draw);
  }
  // The outgoing poster was already in the DOM. Keep it on screen during
  // decode, without blocking navigation or waiting indefinitely on an image.
  ctx.drawImage(old, 0, 0, 896, 590);
  stage.append(frame);
  print
    .decode()
    .then(() => {
      if (ended || !frame.isConnected) return finish();
      clearTimeout(decodeDeadline);
      const next = (edge === "rain" && reverse) || (edge === "lamp" && !reverse) ? rainPrint(print) : print;
      show(ctx, reverse ? next : old, reverse ? old : next);
    })
    .catch(finish);
  return { finish, done };
}
