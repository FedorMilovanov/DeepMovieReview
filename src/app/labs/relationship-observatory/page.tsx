import type { Metadata } from "next";
import Link from "next/link";
import { RelationshipObservatoryLab } from "@/components/labs/relationship-observatory-lab";
import { SITE_NAME } from "@/data/site-identity";

export const metadata: Metadata = {
  title: "Relationship Observatory R&D Lab",
  description: "Internal prototype for the CAUSTICS Relationship Observatory.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function RelationshipObservatoryLabPage() {
  return (
    <>
      <div className="sectionShell" style={{ paddingBottom: 0 }}>
        <Link className="microLabel" href="/">← {SITE_NAME}</Link>
      </div>
      <RelationshipObservatoryLab />
    </>
  );
}
