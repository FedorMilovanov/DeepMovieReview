import { ClaimLedgerNote } from "@/components/claim-ledger-note";
import { VerdictCore } from "@/components/experience/verdict-core";
import type { FilmModuleRenderContext } from "@/components/film-modules/module-components";
import type { FinalSynthesisModule } from "@/lib/film-package";
import { confidenceLabels } from "@/lib/presentation-labels";

export function FinalSynthesisModuleView({
  module,
  context,
}: {
  module: FinalSynthesisModule;
  context?: FilmModuleRenderContext;
}) {
  return (
    <section id={module.id} className="sectionShell sectionRule filmModule filmFinalSynthesis">
      <div className="sectionIndex">{module.eyebrow ?? "Итоговый синтез"}</div>
      <h2>{module.heading}</h2>

      <div className="filmFinalCoreGrid">
        <div className="filmFinalCoreThesis">
          <span className="microLabel">Тезис / без сводной оценки</span>
          <p className="filmFinalThesis">{module.thesis}</p>
        </div>
        <VerdictCore />
      </div>

      <div className="filmSynthesisFacets" role="group" aria-label="Независимые грани синтеза">
        {module.facets.map((facet) => (
          <article key={facet.key}>
            <span>{facet.label}</span>
            <strong>{facet.value}</strong>
          </article>
        ))}
      </div>

      <div className="filmFinalVerdict">
        <span className="microLabel">Итоговый синтез / достоверность {confidenceLabels[module.confidence]}
          <ClaimLedgerNote stated={module.confidence} support={module.support} evidenceById={context?.evidenceById} />
        </span>
        <p>{module.verdict}</p>
        {module.qualifications.length > 0 ? (
          <ul>
            {module.qualifications.map((qualification) => <li key={qualification}>{qualification}</li>)}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
