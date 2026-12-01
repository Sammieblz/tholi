import type { NavigationModel } from "../capabilities";
import { bm25, words } from "../../../../packages/nlp/retrieval";
import { createFakeNavigationModel } from "./fake-navigation-model";

/** Local compute uses the development transport and never creates provider liability. */
export function createDeterministicNavigationModel(): NavigationModel {
  const development = createFakeNavigationModel();
  return {
    async infer(input, context) {
      const base = await development.infer(input, context),
        observation = input.observation;
      const candidates = observation.controls.filter(
        (control) =>
          control.eligible &&
          control.visible &&
          control.enabled &&
          !control.occluded &&
          control.risk === "ordinary",
      );
      const text = candidates.map((control) =>
        [control.label, control.context, control.description]
          .filter(Boolean)
          .join(" "),
      );
      const scores = bm25(observation.context.goal, text);
      const ranked = candidates
        .map((control, index) => ({ control, score: scores[index] }))
        .sort((a, b) => b.score - a.score);
      const first = ranked[0],
        second = ranked[1];
      const query = words(observation.context.goal).join(" ");
      const exact = candidates.filter(
        (control) => words(control.label).join(" ") === query,
      );
      const selected =
        exact.length === 1
          ? exact[0]
          : first &&
              first.score > 0 &&
              (!second ||
                first.score - second.score >
                  0.15 * Math.max(first.score, second.score))
            ? first.control
            : undefined;
      const grounded = observation.omissions.reasons.includes("partial-scan")
        ? undefined
        : selected;
      return {
        ...base,
        usage: { ...base.usage, model: "tholi-grounded-local-v1" },
        proposal: grounded
          ? {
              kind: "guide" as const,
              reference: { ...grounded.reference },
              message: "Follow the highlighted control.",
            }
          : {
              kind: "unsupported" as const,
              reason: ranked.length
                ? "The current controls need a clearer destination or another observation."
                : "No eligible control is present in this observation.",
            },
      };
    },
  };
}
