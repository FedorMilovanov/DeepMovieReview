import { NextResponse } from "next/server";
import { getDraftCoverReelEntries } from "@/data/cover-reel";
import { isPreviewContentEnabled } from "@/data/site-config";

/** Request-time gate for the reel's draft layer (shape-(1) preview fix, docs/77).
 *
 * `/` is a static route: its server graph may never read the preview flag — a
 * build-time read freezes the value into served bytes. The draft half of the
 * reel therefore travels through THIS handler, which is rendered per request
 * and reads the flag here, now. Opt-out and public deployments get an empty
 * list and the published projection is all anyone receives. */
export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const entries = isPreviewContentEnabled() ? getDraftCoverReelEntries() : [];
  return NextResponse.json(
    { entries },
    { headers: { "cache-control": "no-store" } },
  );
}
