import type { Metadata } from "next";
import Link from "next/link";
import { MoralLensLab } from "@/components/labs/moral-lens-lab";
import { SITE_NAME } from "@/data/site-identity";

export const metadata: Metadata = {
  title: "Moral Lens R&D Lab",
  description: "Internal prototype for the CAUSTICS Moral Lens cursor grammar.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function MoralLensLabPage() {
  return (
    <>
      <div className="sectionShell" style={{ paddingBottom: 0 }}>
        <Link className="microLabel" href="/">← {SITE_NAME}</Link>
      </div>
      <MoralLensLab />
    </>
  );
}
