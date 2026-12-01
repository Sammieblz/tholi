import { createHash } from "node:crypto";
import type { PoolClient } from "pg";
import { identityAndScope } from "./migrations/001-identity-and-scope";
import { serviceData } from "./migrations/002-service-data";
import { portableIdentity } from "./migrations/003-portable-identity";
import { tenantAuthorization } from "./migrations/004-tenant-authorization";
import { durableJobs } from "./migrations/005-durable-jobs";
import { mailStorageSupport } from "./migrations/006-mail-storage-support";
import { portableObservability } from "./migrations/007-observability";
import { inferenceAccounting } from "./migrations/008-inference-accounting";
import { productPlans } from "./migrations/009-product-plans";
import { savedData } from "./migrations/010-saved-data";
import { accountLifecycle } from "./migrations/011-account-lifecycle";
import { providerConnections } from "./migrations/012-provider-connections";
import { customerInference } from "./migrations/013-customer-inference";
import { navigationKnowledge } from "./migrations/014-navigation-knowledge";
import { identityRetention } from "./migrations/015-identity-retention";
import { jobAdmission } from "./migrations/016-job-admission";
import { subscriptionBilling } from "./migrations/017-subscription-billing";
import { organizationPilot } from "./migrations/018-organization-pilot";
import { pilotObservations } from "./migrations/019-pilot-observations";
import { documentationJobs } from "./migrations/020-documentation-jobs";

export interface DatabaseMigration {
  readonly version: number;
  readonly name: string;
  readonly sql: string;
  readonly checksum: string;
}

function migration(
  version: number,
  name: string,
  sql: string,
): DatabaseMigration {
  return Object.freeze({
    version,
    name,
    sql,
    checksum: createHash("sha256").update(sql).digest("hex"),
  });
}

/** Append new versions; editing an applied body deliberately fails verification. */
export const migrations: readonly DatabaseMigration[] = Object.freeze([
  migration(1, "identity-and-scope", identityAndScope),
  migration(2, "service-data", serviceData),
  migration(3, "portable-identity", portableIdentity),
  migration(4, "tenant-authorization", tenantAuthorization),
  migration(5, "durable-jobs", durableJobs),
  migration(6, "mail-storage-support", mailStorageSupport),
  migration(7, "portable-observability", portableObservability),
  migration(8, "inference-accounting", inferenceAccounting),
  migration(9, "product-plans", productPlans),
  migration(10, "saved-data", savedData),
  migration(11, "account-lifecycle", accountLifecycle),
  migration(12, "provider-connections", providerConnections),
  migration(13, "customer-inference", customerInference),
  migration(14, "navigation-knowledge", navigationKnowledge),
  migration(15, "identity-retention", identityRetention),
  migration(16, "job-admission", jobAdmission),
  migration(17, "subscription-billing-storage", subscriptionBilling),
  migration(18, "organization-pilot", organizationPilot),
  migration(19, "pilot-observations", pilotObservations),
  migration(20, "documentation-jobs", documentationJobs),
]);

export interface MigrationOptions {
  /** Apply an explicit prefix for upgrade validation. Downgrades are refused. */
  target?: number;
  /** Existing non-owner runtime role. Role names are not part of migration bytes. */
  runtimeRole?: string;
  /** Dedicated non-owner dispatcher/handler role, never the HTTP role. */
  workerRole?: string;
}

async function grantWorker(client: PoolClient, role: string) {
  const identifier = runtimeIdentifier(role);
  await validateWorkerRole(client, role);
  if (
    !(
      await client.query(
        "SELECT to_regprocedure('tholi.claim_jobs(text,integer,integer,jsonb)') AS helper",
      )
    ).rows[0]?.helper
  )
    return;
  await client.query(`GRANT USAGE ON SCHEMA tholi TO ${identifier}`);
  if (
    (
      await client.query(
        "SELECT to_regclass('tholi.organization_crawls') AS present",
      )
    ).rows[0]?.present
  )
    await client.query(
      `GRANT EXECUTE ON FUNCTION tholi.organization_crawl_step(uuid,uuid,uuid,uuid,integer,jsonb,jsonb,jsonb) TO ${identifier}`,
    );
  await client.query(`GRANT SELECT ON tholi.schema_migrations,tholi.accounts,tholi.workspaces,
    tholi.memberships,tholi.consents,tholi.jobs,tholi.outbox TO ${identifier}`);
  await client.query(
    `GRANT INSERT ON tholi.jobs,tholi.outbox TO ${identifier}`,
  );
  await client.query(
    `GRANT UPDATE (sync_revision,updated_at) ON tholi.workspaces TO ${identifier}`,
  );
  await client.query(`GRANT UPDATE (status,result_count,last_error_code,claim_token,lease_owner,lease_expires_at,revision,updated_at)
    ON tholi.jobs TO ${identifier}`);
  await client.query(
    `GRANT UPDATE (status,published_at) ON tholi.outbox TO ${identifier}`,
  );
  await client.query(`GRANT EXECUTE ON FUNCTION tholi.actor_account_id(),tholi.actor_workspace_id(),
    tholi.current_member_role(uuid),tholi.claim_jobs(text,integer,integer,jsonb),
    tholi.heartbeat_job(uuid,uuid,uuid,integer),tholi.fail_job(uuid,uuid,uuid,text,text,integer),
    tholi.broker_prune_candidates(integer,integer),tholi.prune_expired_brokers(integer) TO ${identifier}`);
  if (
    (await client.query("SELECT to_regclass('tholi.private_files') AS present"))
      .rows[0]?.present
  ) {
    await client.query(`GRANT SELECT ON tholi.requests,tholi.identity_delivery_contacts,tholi.support_requests,
      tholi.private_files,tholi.external_effects,tholi.external_attempts TO ${identifier}`);
    await client.query(
      `GRANT INSERT ON tholi.external_effects,tholi.external_attempts TO ${identifier}`,
    );
    await client.query(
      `GRANT UPDATE(state,finished_at) ON tholi.external_attempts TO ${identifier}`,
    );
    await client.query(
      `GRANT UPDATE(status,updated_at) ON tholi.requests TO ${identifier}`,
    );
    await client.query(`GRANT EXECUTE ON FUNCTION tholi.schedule_file_expiry(integer),tholi.prepare_file_cleanup(uuid,uuid,uuid),
      tholi.finish_external_effect(uuid,uuid,uuid,uuid,text,text,integer),tholi.require_live_external_lease(uuid,uuid,uuid) TO ${identifier}`);
  }
  if (
    (
      await client.query(
        "SELECT to_regclass('tholi.security_audit') AS present",
      )
    ).rows[0]?.present
  )
    await client.query(
      `GRANT EXECUTE ON FUNCTION tholi.prune_observability(integer),tholi.job_health(),tholi.valid_job_correlation(jsonb) TO ${identifier}`,
    );
  if (
    (
      await client.query(
        "SELECT to_regprocedure('tholi.reconcile_inference(uuid,uuid,uuid,uuid)') AS present",
      )
    ).rows[0]?.present
  )
    await client.query(`GRANT EXECUTE ON FUNCTION tholi.schedule_inference_reconciliation(integer,integer),
      tholi.reconcile_inference(uuid,uuid,uuid,uuid),tholi.inference_health() TO ${identifier}`);
  if (
    (
      await client.query(
        "SELECT to_regprocedure('tholi.refill_free_plans(integer)') AS present",
      )
    ).rows[0]?.present
  )
    await client.query(
      `GRANT EXECUTE ON FUNCTION tholi.refill_free_plans(integer) TO ${identifier}`,
    );
  if (
    (
      await client.query(
        "SELECT to_regprocedure('tholi.authorize_saved_export(uuid,uuid,uuid,uuid)') AS present",
      )
    ).rows[0]?.present
  )
    await client.query(
      `GRANT EXECUTE ON FUNCTION tholi.authorize_saved_export(uuid,uuid,uuid,uuid),
        tholi.valid_saved_receipt(jsonb) TO ${identifier}`,
    );
  if (
    (
      await client.query(
        "SELECT to_regprocedure('tholi.cleanup_account_deletion(uuid,uuid,uuid,uuid,integer)') AS present",
      )
    ).rows[0]?.present
  )
    await client.query(`GRANT EXECUTE ON FUNCTION tholi.cleanup_account_deletion(uuid,uuid,uuid,uuid,integer),
      tholi.authorize_account_export(uuid,uuid,uuid,uuid),tholi.valid_account_export_metadata(jsonb,boolean),
      tholi.current_account_export_allowed(jsonb),tholi.valid_saved_text(jsonb,integer) TO ${identifier}`);
  if (
    (
      await client.query(
        "SELECT to_regprocedure('tholi.prune_identity_metadata(integer)') AS present",
      )
    ).rows[0]?.present
  )
    await client.query(
      `GRANT EXECUTE ON FUNCTION tholi.prune_identity_metadata(integer) TO ${identifier}`,
    );
}

async function validateWorkerRole(client: PoolClient, role: string) {
  await validateRuntimeRole(client, role);
  const result = await client.query<{ unsafe: boolean }>(
    `SELECT EXISTS (
    SELECT FROM pg_roles r WHERE pg_has_role($1::name,r.oid,'SET')
      AND CASE WHEN to_regclass('tholi.sessions') IS NULL THEN false ELSE
        has_table_privilege(r.oid,'tholi.sessions','SELECT')
        OR CASE WHEN to_regclass('tholi.provider_connections') IS NULL THEN false ELSE
          has_table_privilege(r.oid,'tholi.provider_connections','SELECT,INSERT,UPDATE') END
        OR CASE WHEN to_regclass('tholi.credit_grants') IS NULL THEN false ELSE
          (has_table_privilege(r.oid,'tholi.credit_grants','INSERT')
            OR has_table_privilege(r.oid,'tholi.plan_versions','INSERT')
            OR has_table_privilege(r.oid,'tholi.entitlements','INSERT,UPDATE')) END
        OR CASE WHEN to_regprocedure('tholi.provision_personal_account(uuid,uuid)') IS NULL THEN false
          ELSE has_function_privilege(r.oid,'tholi.provision_personal_account(uuid,uuid)','EXECUTE') END
        END) AS unsafe`,
    [role],
  );
  if (result.rows[0]?.unsafe)
    throw new Error(
      "Worker role must not assume credential, provisioning or funding access.",
    );
}

type AppliedMigration = Pick<
  DatabaseMigration,
  "version" | "name" | "checksum"
>;

// A database-local session lock spans individual migration transactions. A second
// operator fails promptly instead of waiting behind an unbounded rollout.
const lockKey = [1414025036, 28];

const mutableTables = [
  "accounts",
  "workspaces",
  "memberships",
  "sessions",
  "session_refresh_tokens",
  "consents",
  "requests",
  "entitlements",
  "credit_reservations",
  "saved_artifacts",
  "jobs",
  "outbox",
  "provider_connections",
  "navigation_knowledge_sites",
  "organization_policies",
  "organization_workflows",
  "organization_knowledge_sources",
] as const;

const appendOnlyTables = [
  "identity_links",
  "plan_versions",
  "credit_grants",
  "credit_settlements",
  "usage_records",
  "organization_workflow_versions",
  "organization_policy_versions",
  "organization_crawls",
  "organization_pilot_observations",
] as const;

function runtimeIdentifier(role: string): string {
  if (
    !/^[A-Za-z_][A-Za-z0-9_$]{0,62}$/.test(role) ||
    role.toLowerCase() === "public" ||
    role.toLowerCase().startsWith("pg_")
  )
    throw new Error("Use an existing dedicated PostgreSQL runtime role.");
  return '"' + role + '"';
}

async function validateRuntimeRole(client: PoolClient, role: string) {
  const { rows } = await client.query<{ unsafe: boolean }>(
    `SELECT r.rolsuper OR r.rolcreatedb OR r.rolcreaterole OR r.rolbypassrls
       OR pg_has_role(r.oid, current_user, 'SET')
       OR EXISTS (
         SELECT FROM pg_namespace n
          WHERE n.nspname = 'tholi' AND pg_has_role(r.oid, n.nspowner, 'SET')
       )
       OR EXISTS (
         SELECT FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = 'tholi' AND pg_has_role(r.oid, c.relowner, 'SET')
       )
       OR EXISTS (
         SELECT FROM pg_roles privileged
          WHERE (privileged.rolsuper OR privileged.rolcreatedb
            OR privileged.rolcreaterole OR privileged.rolbypassrls
            OR privileged.rolname IN ('pg_read_all_data', 'pg_write_all_data',
              'pg_read_server_files', 'pg_write_server_files',
              'pg_execute_server_program'))
            AND pg_has_role(r.oid, privileged.oid, 'SET')
       ) AS unsafe
       FROM pg_roles r WHERE r.rolname = $1`,
    [role],
  );
  if (rows.length !== 1 || rows[0].unsafe)
    throw new Error(
      "Runtime role must be unprivileged and separate from its migration owner.",
    );
}

async function transaction<T>(
  client: PoolClient,
  work: () => Promise<T>,
): Promise<T> {
  await client.query("BEGIN");
  try {
    await client.query("SET LOCAL search_path = pg_catalog, tholi");
    const result = await work();
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // The caller owns release. Ending the connection makes a failed rollback
      // unusable before that client can return to the pool.
      await client.end().catch(() => {});
    }
    throw error;
  }
}

function checkApplied(rows: AppliedMigration[], target: number) {
  for (let index = 0; index < rows.length; index++) {
    const applied = rows[index];
    const expected = migrations[index];
    if (!expected || applied.version !== expected.version)
      throw new Error("Unknown or non-contiguous database migration history.");
    if (
      applied.name !== expected.name ||
      applied.checksum !== expected.checksum
    )
      throw new Error(
        "Applied database migration differs from this application.",
      );
  }
  if (rows.length > target)
    throw new Error("Database is newer than the requested migration target.");
}

async function appliedMigrations(client: PoolClient) {
  const { rows } = await client.query<AppliedMigration>(
    "SELECT version, name, checksum FROM tholi.schema_migrations ORDER BY version",
  );
  return rows;
}

/** Read-only compatibility check; safe for the non-owner runtime readiness path. */
export async function verifyDatabase(client: PoolClient): Promise<number> {
  const rows = await appliedMigrations(client);
  checkApplied(rows, migrations.length);
  if (rows.length !== migrations.length)
    throw new Error(
      "Database migrations are required before starting the service.",
    );
  return rows.length;
}

async function grantRuntime(client: PoolClient, role: string) {
  const identifier = runtimeIdentifier(role);
  await validateRuntimeRole(client, role);
  const { rows } = await client.query<{ table_name: string }>(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'tholi'",
  );
  const existing = new Set(rows.map((row) => row.table_name));
  if (existing.has("organization_policies"))
    await client.query(
      `GRANT EXECUTE ON FUNCTION tholi.organization_access(uuid) TO ${identifier}`,
    );
  if (existing.has("organization_crawls"))
    await client.query(
      `GRANT EXECUTE ON FUNCTION tholi.store_organization_source(uuid,jsonb,jsonb) TO ${identifier}`,
    );
  await client.query(`GRANT USAGE ON SCHEMA tholi TO ${identifier}`);
  // Durable application tables get no DELETE, TRUNCATE, DDL or future-table
  // default grant. Saved data is tombstoned; bounded ephemeral identity cleanup
  // is granted separately below. Tenant policies are versioned in migrations;
  // broader privileged erasure remains its later lifecycle owner.
  for (const table of mutableTables) {
    if (existing.has(table))
      await client.query(
        `GRANT SELECT, INSERT, UPDATE ON tholi.${table} TO ${identifier}`,
      );
  }
  for (const table of appendOnlyTables) {
    if (existing.has(table))
      await client.query(
        `GRANT SELECT, INSERT ON tholi.${table} TO ${identifier}`,
      );
  }
  for (const table of ["schema_migrations", "credit_ledger"]) {
    if (existing.has(table))
      await client.query(`GRANT SELECT ON tholi.${table} TO ${identifier}`);
  }
  // Only short-lived flow/broker/event rows can be removed by the HTTP runtime.
  for (const table of [
    "identity_flows",
    "identity_brokers",
    "identity_logout_events",
  ]) {
    if (existing.has(table))
      await client.query(
        `GRANT SELECT, INSERT, DELETE ON tholi.${table} TO ${identifier}`,
      );
  }
  if (
    (
      await client.query(
        "SELECT to_regprocedure('tholi.current_member_role(uuid)') AS helper",
      )
    ).rows[0]?.helper
  ) {
    // Revoke old table grants before replacing them with named columns. Replaying
    // grants must not reopen protected ownership/status fields from older versions.
    await client.query(
      `REVOKE INSERT, UPDATE ON tholi.accounts, tholi.workspaces FROM ${identifier}`,
    );
    await client.query(
      `GRANT UPDATE (revision, updated_at, auth_grants_revoked_at) ON tholi.accounts TO ${identifier}`,
    );
    await client.query(
      `GRANT UPDATE (sync_revision, updated_at) ON tholi.workspaces TO ${identifier}`,
    );
    await client.query(`REVOKE UPDATE ON tholi.memberships FROM ${identifier}`);
    await client.query(
      `GRANT UPDATE (role, status, revision, updated_at) ON tholi.memberships TO ${identifier}`,
    );
    await client.query(`GRANT EXECUTE ON FUNCTION tholi.actor_account_id(), tholi.actor_workspace_id(),
      tholi.current_member_role(uuid), tholi.provision_personal_account(uuid,uuid),
      tholi.workspace_credit_totals(uuid) TO ${identifier}`);
  }
  if (existing.has("private_files")) {
    await client.query(
      `GRANT SELECT,INSERT ON tholi.support_requests,tholi.private_files TO ${identifier}`,
    );
    await client.query(
      `GRANT SELECT,INSERT,UPDATE ON tholi.identity_delivery_contacts TO ${identifier}`,
    );
    await client.query(
      `GRANT EXECUTE ON FUNCTION tholi.valid_diagnostic_snapshot(jsonb) TO ${identifier}`,
    );
  }
  if (existing.has("security_audit")) {
    await client.query(`GRANT INSERT ON tholi.security_audit TO ${identifier}`);
    await client.query(
      `GRANT SELECT,INSERT,DELETE ON tholi.product_events TO ${identifier}`,
    );
    await client.query(
      `GRANT EXECUTE ON FUNCTION tholi.valid_product_event(jsonb),tholi.valid_job_correlation(jsonb),tholi.lock_product_analytics_consent() TO ${identifier}`,
    );
  }
  if (existing.has("inference_reservations")) {
    await client.query(`GRANT SELECT ON tholi.credit_allocations,tholi.credit_refunds,
      tholi.inference_reservations,tholi.inference_policy_versions,tholi.inference_control TO ${identifier}`);
    await client.query(`GRANT EXECUTE ON FUNCTION tholi.allocate_credit_lots(uuid,uuid),
      tholi.reserve_inference(uuid,uuid,text,timestamptz),tholi.mark_inference_dispatched(uuid,uuid),
      tholi.record_inference_outcome(uuid,uuid,text,text,bigint,bigint,bigint,bigint,text),
      tholi.finish_inference(uuid,uuid,text,text,bigint,bigint,bigint,bigint,text),
      tholi.inference_usage(uuid,uuid),tholi.refund_inference(uuid,uuid,text,bigint) TO ${identifier}`);
  }
  if (existing.has("free_program_enrollments")) {
    await client.query(`GRANT EXECUTE ON FUNCTION tholi.read_product_catalog(),tholi.read_effective_product_plan(),
      tholi.enroll_free() TO ${identifier}`);
    await client.query(
      `GRANT SELECT ON tholi.free_program_enrollments,tholi.free_program_grants TO ${identifier}`,
    );
  }
  if (existing.has("billing_workspaces")) {
    // Metadata reads only. Financial writes and unscoped ingress are not HTTP
    // table privileges, and payment execution is not enabled by this migration.
    await client.query(`GRANT SELECT ON tholi.billing_workspaces,tholi.billing_subscriptions,
      tholi.billing_operations,tholi.billing_invoices TO ${identifier}`);
    await client.query(
      `GRANT EXECUTE ON FUNCTION tholi.read_product_catalog(integer) TO ${identifier}`,
    );
  }
  if (existing.has("provider_connections")) {
    await client.query(`GRANT EXECUTE ON FUNCTION tholi.valid_sealed_provider_key(jsonb),
      tholi.provider_connection_current(uuid,bigint,bytea),
      tholi.mark_provider_connection_verified(uuid,bigint,bytea) TO ${identifier}`);
  }
  if (
    (
      await client.query(
        "SELECT to_regprocedure('tholi.reserve_inference(uuid,uuid,text,timestamptz,jsonb)') AS present",
      )
    ).rows[0]?.present
  ) {
    await client.query(`GRANT EXECUTE ON FUNCTION
      tholi.reserve_inference(uuid,uuid,text,timestamptz,jsonb),
      tholi.record_inference_outcome(uuid,uuid,text,text,bigint,bigint,bigint,bigint,text,jsonb),
      tholi.finish_inference(uuid,uuid,text,text,bigint,bigint,bigint,bigint,text,jsonb),
      tholi.valid_inference_usage_details(jsonb,bigint,bigint,text)
      TO ${identifier}`);
  }
  if (existing.has("navigation_knowledge_sites"))
    await client.query(`GRANT EXECUTE ON FUNCTION tholi.valid_navigation_knowledge(jsonb),
      tholi.valid_public_saved_data(integer,text,jsonb,jsonb),
      tholi.navigation_knowledge_expiry(jsonb,timestamptz) TO ${identifier}`);
  if (
    (
      await client.query(
        "SELECT to_regprocedure('tholi.lock_saved_data_consent()') AS present",
      )
    ).rows[0]?.present
  )
    await client.query(
      `GRANT EXECUTE ON FUNCTION tholi.lock_saved_data_consent(),tholi.resolve_owned_file_workspace(uuid),
        tholi.valid_saved_text(jsonb,integer),tholi.valid_saved_data(text,jsonb,jsonb),
        tholi.valid_saved_receipt(jsonb),tholi.valid_saved_export(jsonb) TO ${identifier}`,
    );
  if (
    (
      await client.query(
        "SELECT to_regprocedure('tholi.read_saved_data_storage()') AS present",
      )
    ).rows[0]?.present
  )
    await client.query(
      `GRANT EXECUTE ON FUNCTION tholi.read_saved_data_storage(),tholi.valid_account_export_metadata(jsonb,boolean),
        tholi.valid_account_export(jsonb,text),tholi.current_account_export_allowed(jsonb),
        tholi.revoke_current_account_grants(timestamptz),tholi.request_account_deletion(uuid,uuid,bigint,uuid) TO ${identifier}`,
    );
}

/**
 * One operator-owned, idle PoolClient for the entire run. No HTTP startup,
 * environment reads, cloud SDKs, automatic seeds or SQLite import occur here.
 * Tenant policies are versioned with the schema; repositories still scope queries.
 */
export async function migrateDatabase(
  client: PoolClient,
  options: MigrationOptions = {},
): Promise<{ version: number; applied: number[] }> {
  const target = options.target ?? migrations.length;
  if (!Number.isSafeInteger(target) || target < 0 || target > migrations.length)
    throw new Error("Unknown database migration target.");
  if (options.runtimeRole !== undefined) runtimeIdentifier(options.runtimeRole);
  if (options.workerRole !== undefined) runtimeIdentifier(options.workerRole);
  if (
    options.workerRole !== undefined &&
    options.workerRole === options.runtimeRole
  )
    throw new Error("HTTP and worker database roles must be distinct.");
  const lock = await client.query<{ locked: boolean }>(
    "SELECT pg_try_advisory_lock($1, $2) AS locked",
    lockKey,
  );
  if (!lock.rows[0]?.locked)
    throw new Error("Another database migration is already running.");
  let failed = false;
  try {
    if (options.runtimeRole !== undefined)
      await validateRuntimeRole(client, options.runtimeRole);
    if (options.workerRole !== undefined)
      await validateWorkerRole(client, options.workerRole);
    await transaction(client, async () => {
      await client.query("CREATE SCHEMA IF NOT EXISTS tholi");
      await client.query(`CREATE TABLE IF NOT EXISTS tholi.schema_migrations (
        version integer PRIMARY KEY CHECK (version > 0),
        name text NOT NULL CHECK (length(name) > 0),
        checksum text NOT NULL CHECK (checksum ~ '^[a-f0-9]{64}$'),
        applied_at timestamptz NOT NULL DEFAULT now()
      )`);
    });
    const rows = await appliedMigrations(client);
    checkApplied(rows, target);
    const applied: number[] = [];
    for (const item of migrations.slice(rows.length, target)) {
      await transaction(client, async () => {
        await client.query(item.sql);
        await client.query(
          "INSERT INTO tholi.schema_migrations (version, name, checksum) VALUES ($1, $2, $3)",
          [item.version, item.name, item.checksum],
        );
      });
      applied.push(item.version);
    }
    if (options.runtimeRole !== undefined)
      await transaction(client, () =>
        grantRuntime(client, options.runtimeRole!),
      );
    if (options.workerRole !== undefined)
      await transaction(client, () => grantWorker(client, options.workerRole!));
    return { version: target, applied };
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    try {
      await client.query("SELECT pg_advisory_unlock($1, $2)", lockKey);
    } catch (error) {
      if (!failed) throw error;
    }
  }
}
