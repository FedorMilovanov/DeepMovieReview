import type { Metadata } from "next";
import Link from "next/link";
import { SceneAutopsyLab } from "@/components/labs/scene-autopsy-lab";
import { SITE_NAME } from "@/data/site-identity";

export const metadata: Metadata = {
  title: "Scene Autopsy R&D Lab",
  description: "Internal prototype for CAUSTICS scene evidence analysis.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function SceneAutopsyLabPage() {
  return (
    <>
      <div className="sectionShell" style={{ paddingBottom: 0 }}>
        <Link className="microLabel" href="/">← {SITE_NAME}</Link>
      </div>
      <SceneAutopsyLab />
    </>
  );
}
