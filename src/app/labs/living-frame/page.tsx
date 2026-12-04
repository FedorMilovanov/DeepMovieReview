import type { Metadata } from "next";
import Link from "next/link";
import { LivingFrameLab } from "@/components/labs/living-frame-lab";
import { SITE_NAME } from "@/data/site-identity";

export const metadata: Metadata = {
  title: "Living Frame R&D Lab",
  description: "Internal prototype for the CAUSTICS Living Frame system.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function LivingFrameLabPage() {
  return (
    <>
      <div className="sectionShell" style={{ paddingBottom: 0 }}>
        <Link className="microLabel" href="/">← {SITE_NAME}</Link>
      </div>
      <LivingFrameLab />
    </>
  );
}
