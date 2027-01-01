import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// A symbolic prop on the back of the lighting stand. Faces the reverse
// camera. There is deliberately no simulated film feed or recorded signal.
export type ReverseProp = "monitor" | "radio";

export function reverseProp(kind: ReverseProp) {
  const hardware = new Map<T.Material, T.BufferGeometry[]>();
  const enamel = (color: number, metalness = .5, roughness = .4) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const shell = enamel(0x263244);
  const face = enamel(0x13181e, .18);
  const trim = enamel(0xc9b58e, .8, .26);
  const inset = enamel(0x080c10, .03);
  const ivory = enamel(0xfde5bb, .16);
  const steel = enamel(0x9aaab6, .75);
  const light = (color: number) => new T.MeshBasicMaterial({ color, toneMapped: false });
  const tally = light(0xff3d25);
  function put(material: T.Material, geometry: T.BufferGeometry) {
    if (!hardware.has(material)) hardware.set(material, []);
    hardware.get(material)!.push(geometry);
    return geometry;
  }
  function box(m: T.Material, x: number, y: number, z: number, w: number, h: number, d: number, r = .009) {
    return put(m, new RoundedBoxGeometry(w, h, d, 2, r).translate(x, y, z));
  }
  function dial(m: T.Material, x: number, y: number, z: number, r: number, d: number) {
    return put(m, new T.CylinderGeometry(r, r, d, 28).rotateX(Math.PI / 2).translate(x, y, z));
  }
  function knob(x: number, y: number, r: number) {
    dial(trim, x, y, .264, r + .013, .02);
    dial(face, x, y, .297, r, .065);
    dial(steel, x, y, .334, r * .8, .012);
    box(ivory, x, y + r * .64, .341, .012, r * .62, .006);
  }
  function cable(points: number[][], thickness: number, m: T.Material) {
    const curve = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)));
    put(m, new T.TubeGeometry(curve, points.length * 3, thickness, 8));
  }

  box(shell, 0, -.18, -.33, .18, .16, .6);
  box(trim, 0, -.18, -.33, .19, .17, .04);
  if (kind === "monitor") {
    box(shell, 0, 0, -.035, 1.26, .91, .54, .061);
    box(trim, 0, 0, .224, 1.24, .89, .04, .025);
    box(face, 0, 0, .24, 1.20, .85, .035);
    box(inset, -.105, .02, .254, .92, .726, .1, .05);
    const colors = [0xe8ecdc, 0xe6c345, 0x54d8e7, 0x559d77, 0xaa518b, 0xc5353a, 0x39578d];
    colors.forEach((color, i) => {
      box(light(color), -.465 + i * .12, .078, .304, .121, .51, .01, .003);
      box(light(0xcacaca - i * 0x1d1d1d), -.465 + i * .12, -.234, .304, .121, .115, .01);
    });
    for (let i = 0; i < 36; i++)
      box(face, -.105, -.289 + i * .0175, .31, .843, .003, .003);
    for (let i = 0; i < 6; i++) box(inset, .472, .34 - i * .03, .261, .151, .014, .012);
    knob(.471, .067, .066);
    knob(.471, -.115, .066);
    for (let i = 0; i < 4; i++) box(i ? steel : tally, .405 + i * .047, -.293, .278, .03, .062, .05);
    box(inset, 0, .47, .12, .34, .085, .16);
    box(tally, 0, .47, .204, .261, .046, .016);
    for (let i = 0; i < 12; i++) box(inset, 0, .456, -.22 + i * .021, .81, .009, .009);
  } else {
    box(shell, 0, 0, -.056, 1.49, .665, .56, .055);
    box(trim, 0, 0, .219, 1.475, .64, .038);
    box(face, 0, 0, .237, 1.436, .603, .035);
    box(inset, -.046, .059, .257, .696, .29, .029);
    box(light(0x68d8cf), -.046, .059, .27, .61, .184, .018);
    for (let i = 0; i < 19; i++)
      box(inset, -.316 + i * .03, .125, .28, .008, i % 3 ? .038 : .075, .005);
    box(tally, .045, .059, .285, .012, .175, .007);
    for (let i = 0; i < 9; i++) box(i === 0 ? tally : steel, -.354 + i * .076, -.187, .288, .055, .074, .063);
    knob(.523, .024, .128);
    knob(-.545, .104, .082);
    dial(steel, -.55, -.149, .298, .062, .095);
    for (let i = 0; i < 11; i++) box(inset, .09, .332, -.265 + i * .036, .74, .012, .019);
    // Hand microphone on a return spring, with strain relief at both ends.
    box(shell, -.888, .004, .173, .41, .665, .234, .086);
    box(face, -.888, .013, .246, .37, .576, .141, .059);
    for (let i = 0; i < 7; i++) box(inset, -.888, .193 - i * .042, .317, .26, .023, .017);
    box(trim, -.888, -.18, .318, .14, .055, .016);
    box(steel, -1.087, .054, .16, .049, .23, .102);
    const wire = Array.from({ length: 111 }, (_, i) => {
      const t = i / 110;
      const a = i * Math.PI * .24;
      return [-.89 + .34 * t + .046 * Math.cos(a), -.53 - .33 * Math.sin(t * Math.PI), .27 + .048 * Math.sin(a)];
    });
    cable([[-.89,-.27,.17],[-.89,-.44,.22],...wire,[-.54,-.414,.37],[-.55,-.149,.345]], .018, inset);
    cable([[.588,.305,-.11],[.595,.48,-.11],[.65,.854,-.1],[.73,1.12,-.1]], .017, steel);
    box(inset, .588, .362, -.11, .129, .105, .12);
  }
  const group = new T.Group();
  for (const [m, list] of hardware) {
    const geometry = mergeGeometries(list.map(g => g.index ? g.toNonIndexed() : g));
    group.add(new T.Mesh(geometry, m));
  }
  group.rotation.y = Math.PI;
  group.position.set(0, 1.96, -.95);
  return group;
}
