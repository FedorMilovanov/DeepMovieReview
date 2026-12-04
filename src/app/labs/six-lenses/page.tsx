import type { Metadata } from "next";
import Link from "next/link";
import { SixLensesLab } from "@/components/labs/six-lenses-lab";
import { SITE_NAME } from "@/data/site-identity";

export const metadata: Metadata = {
  title: "Six Lenses R&D Lab",
  description: "Internal prototype for the six CAUSTICS analysis lenses.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function SixLensesLabPage() {
  return (
    <>
      <div className="sectionShell" style={{ paddingBottom: 0 }}>
        <Link className="microLabel" href="/">← {SITE_NAME}</Link>
      </div>
      <SixLensesLab />
    </>
  );
}
