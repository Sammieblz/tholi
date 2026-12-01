import { expect, it } from "vitest";
import { createDeterministicNavigationModel } from "../../../apps/api/src/adapters/deterministic-navigation-model";
import { navigationModelObservation } from "../../support/navigation-model-fixture";
import {
  resolveModelBudget,
  modelResponseSchema,
} from "../../../apps/api/src/application/model-contracts";

it("grounds deterministic proposals in the requested control and rejects ambiguity, partial perception and risky matches", async () => {
  const observation = navigationModelObservation(),
    model = createDeterministicNavigationModel();
  observation.context.goal = "Open account settings";
  const target = observation.controls[0];
  observation.controls = [
    {
      ...target,
      reference: { ...target.reference, controlId: "w0000000000000001-2" },
      label: "Help",
    },
    target,
  ];
  const context = {
    requestId: crypto.randomUUID(),
    signal: new AbortController().signal,
    deadlineAt: Date.now() + 10000,
  };
  const infer = async () =>
    modelResponseSchema.parse(
      await model.infer({ observation, budget: resolveModelBudget() }, context),
    );
  const result = await infer();
  expect(result.proposal).toMatchObject({
    kind: "guide",
    reference: target.reference,
  });
  expect(result.usage).toMatchObject({
    model: "tholi-grounded-local-v1",
    totalTokens: 0,
    source: "fake",
  });
  observation.controls.push({
    ...target,
    reference: { ...target.reference, controlId: "w0000000000000001-3" },
  });
  expect((await infer()).proposal).toMatchObject({ kind: "unsupported" });
  observation.controls.pop();
  observation.omissions.reasons = ["partial-scan"];
  expect((await infer()).proposal).toMatchObject({ kind: "unsupported" });
  observation.omissions.reasons = [];
  target.risk = "consequential";
  expect((await infer()).proposal).toMatchObject({ kind: "unsupported" });
});
