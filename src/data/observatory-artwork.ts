import { existsSync } from "node:fs";
import { join } from "node:path";
import { observatoryDesktopAsset, observatoryMobileAsset } from "@/data/observatory-manifests";
export type ObservatoryArtwork = { src:string; desktop?:string; mobile?:string; original:boolean };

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
  const srcSet=(items:typeof desktop)=>items.map(item=>item.src+" "+item.width+"w").join(", ");
  // The entrance is the owner's still cover plate with programmatic light
  // motion; no background video is shipped, so the plate stays fixed and the
  // loop is perfectly even. The animated film covers live in the reel below.
  return {src:desktop[desktop.length-1].src,desktop:srcSet(desktop),mobile:srcSet(mobile),original:true};
}
