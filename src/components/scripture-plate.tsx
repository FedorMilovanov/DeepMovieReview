/**
 * The proverb the retired name came from, kept as a plate rather than as a name.
 *
 * «Помыслы в сердце человека — глубокие воды, но человек разумный вычерпывает
 * их» (Притчи 20:5) is the reason the product exists stated in one line: the
 * depth belongs to the film and to the person watching it, and the work is the
 * drawing-out. What it is *not* is a claim about the writer's own depth — which
 * is why it never belonged in the masthead, and why the old description's
 * «Глубокие воды: глубокий анализ» read as a boast: the name explained itself
 * with its own adjective.
 *
 * A plate, not a pop-up. An unsolicited overlay would: contradict the product's
 * promise of quiet reading; interrupt the spoiler ladder that lets a reader
 * choose when to go further; and need a fifth live region, a dismiss control and
 * a reduced-motion path to say one sentence. Here the proverb is set where the
 * reader is already asking why a film can be read at all — the methodology page
 * — and, on the home page, after the six lenses rather than over them.
 */
import Link from "next/link";

export function ScripturePlate({
  className = "",
  id,
}: {
  className?: string;
  id?: string;
}) {
  return (
    <figure id={id} className={`scripturePlate ${className}`.trim()}>
      <blockquote>
        <p>
          Помыслы в сердце человека — глубокие воды, но человек разумный
          вычерпывает их.
        </p>
      </blockquote>
      <figcaption>
        <cite>Притчи 20:5</cite>
        <span>
          Глубина здесь — свойство фильма и человека, а не разбора; разбор —
          вторая половина стиха.
        </span>
        <Link className="scriptureLink" href="/methodology#method">
          Почему разбор вообще возможен
        </Link>
      </figcaption>
    </figure>
  );
}
