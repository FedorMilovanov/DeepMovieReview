import { existsSync } from "node:fs";
import { join } from "node:path";
import { observatoryDesktopAsset, observatoryMobileAsset } from "@/data/observatory-manifests";
export type ObservatoryArtwork = { src:string; desktop?:string; mobile?:string; original:boolean; video?:{src:string;width:number;height:number} };

/** The main start screen: the owner's Gemini locked-off cover (a marble arch of
 * caustic light reflected in still water). Generated original, not a film frame;
 * owner-provided, sha256 1b8490e864a655b775645304a1064cd29513cd66c530c9b8ead4b324bd126dda.
 * The poster is the always-present face; the loop plays only when motion is
 * allowed. The Kling caustic column is kept as the second, switchable design. */
export type HeroMainCover = { poster:string; video:string; width:number; height:number };
export function getMainCover(): HeroMainCover {
  return { poster:"/covers/gemini-locked-off-poster.webp", video:"/covers/gemini-locked-off-motion.mp4", width:1280, height:720 };
}
export function getObservatoryArtwork(): ObservatoryArtwork {
  const desktop=observatoryDesktopAsset.variants;
  const mobile=observatoryMobileAsset.variants;
  const exists=[...desktop,...mobile].every(item=>existsSync(join(process.cwd(),"public",item.src.slice(1))));
  if (!exists) return {src:"/art/hero-master.jpg",original:false};
  // Content-version queries defeat stale browser media caches: the cover bytes
  // are replaced in place at the same path, and a cached old loop kept showing
  // on the owner's screen. Bump the version whenever the plates change; the
  // video carries its own sha-prefix version.
  const plateVersion="r46";
  const srcSet=(items:typeof desktop)=>items.map(item=>item.src+"?v="+plateVersion+" "+item.width+"w").join(", ");
  // The depth design plays a GM-02 loop cut of the owner's 10s Gemini master
  // (5196bee kling-v3_a_Hypnotic_cinematic_c.mp4): frames 0..220, 9.208s,
  // 1280x720, libx264 crf20 slow, sha256 b5c331659e22a6e277320b20888eee0c8511597c4509bd9e8cebabc4dd5f6e73.
  // The splice was searched over all start/end pairs for the metric our 1.0s
  // SeamlessLoop dissolve actually blends (last-second window vs first-second
  // window): RMSE 11.5/255 vs 16.5/255 for the hard-cut trim at dd9bc5a, with
  // lower motion mismatch (5.5 vs 7.3). The still WebP plates are derived from
  // frame 0 of that exact loop, so the reduced-motion / lite face matches the
  // motion pixel-for-pixel; the loop crossfades over them only when motion is
  // allowed. The loop file ships next to the plates; if it is absent the hero
  // stays on its still face instead of advertising a video that 404s (the
  // videoAvailable guard carried by the observatory branches, adapted here).
  const videoSrc="/covers/kling-hypnotic-motion.mp4";
  const videoAvailable=existsSync(join(process.cwd(),"public",videoSrc.slice(1)));
  return {src:desktop[desktop.length-1].src+"?v="+plateVersion,desktop:srcSet(desktop),mobile:srcSet(mobile),original:true,
    video:videoAvailable?{src:videoSrc+"?v=b5c33165",width:1280,height:720}:undefined};
}
