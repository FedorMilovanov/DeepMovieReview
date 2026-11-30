import type { VisualAssetManifest } from "@/lib/visual-assets";

const provenance = {
  sourceKind:"generated" as const,
  generator:"GM-02 loop cut (owner Gemini master)",
  createdAt:"2026-11-30",
  promptVersion:"cover-gemini-loop-r46",
  sourceReference:"sha256:b5c331659e22a6e277320b20888eee0c8511597c4509bd9e8cebabc4dd5f6e73",
  editorialNotes:"Still plate derived from frame 0 of the shipped depth loop (the GM-02 splice of the owner's 10s Gemini master): a column of golden caustic light falling through dark water. The portrait variant is a crop of the same frame around the light column. Replaces the earlier Kling-derived plate so the static face matches the motion exactly; original illustration, not a film frame.",
};
export const observatoryDesktopAsset: VisualAssetManifest = {
  schemaVersion:1,id:"platform-observatory-desktop",role:"background",title:"Стартовая обложка — столб caustic-света",alt:"",decorative:true,
  aspectRatio:1280/720,focalPoint:{x:.66,y:.42},textSafeZones:[{x:.04,y:.1,width:.5,height:.62}],subjectSafeZone:{x:.48,y:.02,width:.46,height:.9},
  variants:[
    {id:"cover-gemini-loop-desktop-1280",purpose:"display",src:"/covers/kling-hypnotic.webp",format:"webp",width:1280,height:720,byteSize:44920},
  ],provenance,
};
export const observatoryMobileAsset: VisualAssetManifest = {
  schemaVersion:1,id:"platform-observatory-mobile",role:"background",title:"Стартовая обложка — портретная композиция",alt:"",decorative:true,
  aspectRatio:9/16,focalPoint:{x:.5,y:.42},textSafeZones:[{x:.04,y:.05,width:.92,height:.42}],subjectSafeZone:{x:.16,y:.04,width:.7,height:.84},
  variants:[
    {id:"cover-gemini-loop-mobile-720",purpose:"display",src:"/covers/kling-hypnotic-mobile.webp",format:"webp",width:720,height:1280,byteSize:49760},
  ],provenance,
};
