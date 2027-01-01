import type { ArticleSection } from "@/lib/film-package";
import { scenePrint, type Publication } from "@/data/movie/project";
import { score, type Stop } from "@/data/movie/score";
import { SCREENING_SLUG, watchPath } from "@/lib/movie-path";
import { studyHash } from "@/lib/movie/bookmark";

// Only at pauses that benefit from a change of viewpoint. The chapter and
// the image both come from the projected scene order, never a free URL.
const invitations: Partial<Record<Stop["object"], string>> = {
  rain: "В какой момент смешной дождь становится грустным?",
  globe: "Почему из всех мест на свете Труман выбирает Фиджи?",
  projector: "Чего мы ждём, пока Трумана нет в кадре?",
  vessel: "Что видит Труман там, где Кристоф видит край декорации?",
  seat: "Кому принадлежит разговор, который мы слышим из зала?",
};

export function SceneInvitation({ section, book }: { section: ArticleSection; book: Publication }) {
  const part = score.findIndex(item => "truman-article-" + item.section === section.id);
  const scene = score[part];
  const path = watchPath(book.slug);
  const question = scene && invitations[scene.object];
  if (!question || !path) return null;
  return (
    <a className="sceneInvitation" data-cinema="" data-prop={scene.object} href={path + "#scene-" + (part + 1) + "-1"}>
      <picture><img src={scenePrint(scene.object, 0)} width="448" height="240" alt="" loading="lazy" decoding="async" /></picture>
      <span className="sceneInvitationCopy">
        <small>{scene.title.join(" ")}</small>
        <strong>{question}</strong>
        <span className="sceneInvitationAction"><i aria-hidden="true" />Открыть сцену</span>
      </span>
    </a>
  );
}

export function BridgeMeeting() {
  const href = "/" + studyHash({ slug: SCREENING_SLUG, key: "friend", moment: 0, side: 0 });
  return (
    <a className="bridgeMeeting" data-cinema="" href={href}>
      <span>Труман и Марлон</span>
      Проследить, как меняется доверие <span aria-hidden="true">→</span>
    </a>
  );
}
