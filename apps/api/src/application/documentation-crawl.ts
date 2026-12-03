import { z } from "zod";
import { ORGANIZATION_LIMITS } from "../../../../packages/navigation-core/contracts-organization";

const url = z.string().url().max(2048);
export const crawlCheckpointSchema = z
  .object({
    revision: z.number().int().nonnegative().max(128),
    frontier: z
      .array(z.object({ url, depth: z.number().int().min(0).max(3) }).strict())
      .max(64),
    visited: z.array(url).max(128),
    pages: z.number().int().min(0).max(ORGANIZATION_LIMITS.crawlPages),
    skipped: z.number().int().min(0).max(128),
  })
  .strict();
export type CrawlCheckpoint = z.infer<typeof crawlCheckpointSchema>;
export function initialCrawlCheckpoint(seed: string): CrawlCheckpoint {
  return {
    revision: 0,
    frontier: [{ url: seed, depth: 0 }],
    visited: [],
    pages: 0,
    skipped: 0,
  };
}
export const crawlStepSchema = z
  .object({
    checkpoint: crawlCheckpointSchema,
    page: z
      .object({
        url,
        title: z.string().max(120),
        html: z.string().max(ORGANIZATION_LIMITS.crawlPageBytes),
      })
      .strict()
      .optional(),
  })
  .strict();
export type CrawlStep = z.infer<typeof crawlStepSchema>;
export function crawlFinished(state: CrawlCheckpoint) {
  return (
    !state.frontier.length ||
    state.pages >= ORGANIZATION_LIMITS.crawlPages ||
    state.visited.length >= 48
  );
}
