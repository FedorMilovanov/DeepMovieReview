import { hasScreening, project } from "@/data/movie/project";
import { SPOILER_QUERY_KEY, isSpoilerLevel, parseSpoilerLevel } from "@/lib/spoilers";

const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!hasScreening((await params).slug)) return new Response(null, { status: 404, headers });
  const levels = new URL(request.url).searchParams.getAll(SPOILER_QUERY_KEY);
  if (levels.length > 1 || (levels.length === 1 && !isSpoilerLevel(levels[0])))
    return new Response(null, { status: 400, headers });
  return Response.json(project(parseSpoilerLevel(levels[0])), { headers });
}
