import type { VisualAssetManifest } from "@/lib/visual-assets";

const provenance = {
  sourceKind:"generated" as const,
  generator:"Kling (owner-provided cover)",
  createdAt:"2026-11-29",
  promptVersion:"cover-kling-v1",
  sourceReference:"sha256:bdb7f1a3e52573d1000c4d689b4cfb304c6cc2bdf81eb8e8e04a7b8013247a40",
  editorialNotes:"Owner-provided generated start cover: a column of golden caustic light falling through dark water. Original illustration, not a film frame. Replaces the retired whale observatory plate; the portrait variant is a crop of the same original around the light column, not an independently generated scene.",
};
export const observatoryDesktopAsset: VisualAssetManifest = {
  schemaVersion:1,id:"platform-observatory-desktop",role:"background",title:"Стартовая обложка — столб caustic-света",alt:"",decorative:true,
  aspectRatio:1904/1088,focalPoint:{x:.66,y:.42},textSafeZones:[{x:.04,y:.1,width:.5,height:.62}],subjectSafeZone:{x:.48,y:.02,width:.46,height:.9},
  variants:[
    {id:"cover-kling-desktop-1904",purpose:"display",src:"/covers/kling-hypnotic.webp",format:"webp",width:1904,height:1088,byteSize:114470},
  ],provenance,
};
export const observatoryMobileAsset: VisualAssetManifest = {
  schemaVersion:1,id:"platform-observatory-mobile",role:"background",title:"Стартовая обложка — портретная композиция",alt:"",decorative:true,
  aspectRatio:9/16,focalPoint:{x:.5,y:.42},textSafeZones:[{x:.04,y:.05,width:.92,height:.42}],subjectSafeZone:{x:.16,y:.04,width:.7,height:.84},
  variants:[
    {id:"cover-kling-mobile-720",purpose:"display",src:"/covers/kling-hypnotic-mobile.webp",format:"webp",width:720,height:1280,byteSize:63962},
  ],provenance,
};
