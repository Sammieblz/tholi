import type { Pool } from "pg";
import { withTransaction } from "./postgres";
import { PostgresRepositories } from "./repositories";
import {
  documentationJobStateSchema,
  type DocumentationJobStore,
} from "../application/documentation-jobs";
import type { JobLease } from "../application/job-contracts";

/** Worker SQL access is limited to a checked lease function and existing job completion. */
export class PostgresDocumentationJobs implements DocumentationJobStore {
  private repositories: PostgresRepositories;
  constructor(private pool: Pool) {
    this.repositories = new PostgresRepositories(pool);
  }
  private step(
    lease: JobLease,
    expected: number | null,
    next: unknown,
    metadata: unknown,
    chunks: unknown,
  ) {
    return withTransaction(
      this.pool,
      async (client) => {
        const row = await client.query(
          "SELECT tholi.organization_crawl_step($1,$2,$3,$4,$5,$6,$7,$8) AS state",
          [
            lease.workspaceId,
            lease.accountId,
            lease.id,
            lease.leaseToken,
            expected,
            next,
            metadata,
            chunks === null ? null : JSON.stringify(chunks),
          ],
        );
        return documentationJobStateSchema.parse(row.rows[0].state);
      },
      lease,
    );
  }
  read(lease: JobLease) {
    return this.step(lease, null, null, null, null);
  }
  checkpoint(
    lease: JobLease,
    expected: number,
    state: Parameters<DocumentationJobStore["checkpoint"]>[2],
    source?: Parameters<DocumentationJobStore["checkpoint"]>[3],
  ) {
    return this.step(
      lease,
      expected,
      state,
      source?.metadata ?? null,
      source?.chunks ?? null,
    );
  }
  finish(lease: JobLease, processed: number) {
    return this.repositories.runJob(lease, async () => ({ processed }));
  }
}
