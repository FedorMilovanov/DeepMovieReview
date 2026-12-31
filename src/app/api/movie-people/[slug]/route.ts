import { projectPeople } from "@/data/movie/people";
import { isPreviewContentEnabled } from "@/data/site-config";
import { SPOILER_QUERY_KEY, isSpoilerLevel, parseSpoilerLevel } from "@/lib/spoilers";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const levels = new URL(request.url).searchParams.getAll(SPOILER_QUERY_KEY);
  if (levels.length > 1 || (levels.length === 1 && !isSpoilerLevel(levels[0])))
    return new Response(null, { status: 400, headers });
  const study = projectPeople(slug, parseSpoilerLevel(levels[0]), isPreviewContentEnabled());
  return study ? Response.json(study, { headers }) : new Response(null, { status: 404, headers });
}
