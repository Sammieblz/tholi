# Portable backend, Gemini navigation and desktop expansion

## Decision record

**ADR:** portable backend and service contracts. **Recorded:** 2026-10-28.
**Status:** adopted through [PR #64](https://github.com/Sammieblz/tholi/pull/64), merged 2026-10-28. Implementation proceeds through its dependent tickets; [current API runtime ownership](../architecture/backend.md) records the #26 foundation.

This is the canonical architecture plan for [roadmap #23](https://github.com/Sammieblz/tholi/issues/23) and the decision deliverable for [issue #25](https://github.com/Sammieblz/tholi/issues/25). The navigation baseline prerequisite, [#24](https://github.com/Sammieblz/tholi/issues/24), was merged in [PR #63](https://github.com/Sammieblz/tholi/pull/63), commit `68eac0d47e02b8a77f347e4b63fe8c165e3ead9a`. Its [protocol](../development/testing/navigation-baseline.md) and [dated acceptance evidence](../development/testing/navigation-baseline-2026-10-27.md) remain the comparison baseline. This document does not turn that baseline into evidence for cloud navigation.

Adopt one modular Fastify API, a separately runnable durable-job worker, PostgreSQL for the authenticated service, and replaceable infrastructure adapters. Develop with containers locally, then deploy the same application artifacts on a VM or cloud platform. Preserve the current account-free extension and single-owner SQLite/private-API profile.

Issue #25 changes documentation only. The profiles, ports and hosted routes described below are adopted design requirements, not implemented capabilities. No infrastructure is provisioned, model quality claimed, account flow enabled or production configuration approved here. Website `0.1.1` and extension/API `0.11.0` remain unchanged.

## Current execution scope

On November 17, 2026, the user requested the remaining roadmap work and merges.
The completed #45, #46 and #47 implementation is on main. Continue with #48's
immutable backend delivery through the existing owners. The existing zero-spend
decision and #43 live-quality gate remain in force. Actual beta/customer
evidence, payment policy, production execution and release decisions cannot be
inferred from local fixtures; retain unmet acceptance as pending. Desktop #54
remains excluded under the separate desktop plan.

The [invited beta operating proposal](../development/private-beta.md) owns #49's
offline preparation: supported task/cohort proposal, separate participant choices,
hosted walkthrough, support and stop rules. It does not enable admission or supply
the deferred #43 quality, hosted or customer evidence. Actual beta gates stay open.
That proposal also owns the audience and application priorities supplied on
November 18, with exact repeated tasks and cohort selection still to confirm.

The user explicitly authorized offline preparation and testing of later tickets
on November 17 before beta/customer-evidence dependencies are complete. This
exception permits implementation and review in roadmap order; it does not mark
unperformed acceptance complete or enable live calls, beta, deployment or release.
Use Stripe behind the billing port with local fake events. Desktop feasibility
must cover Windows and macOS; native implementation remains excluded and a
native application/customer validation remains required. The later supplied POC
pack provides Settings and VS Code as reference workflows, as recorded below.

### Desktop reference supplied November 17, 2026

The user supplied `Tholi_Desktop_Dual_POC_Documentation_Pack.zip`, version 1.0
dated October 31, 2026. Archive SHA-256:
`93fd329f05d0a46aea9880fed990265ed9084459373fd8c707e3b6a1c8fb40a3`.
The Tauri and Avalonia Markdown specifications, shared scorecard, handoff and
benchmark template have been read. Their common experiment sections match.
These are design references and proposed acceptance criteria, not measured
results or instructions to create another application during backend work.

For #53, consider Candidate B: Tauri 2 with React/TypeScript presentation and a
separate per-user Rust agent. The agent owns journey state, native observation,
fresh target binding and outcome verification. The Tauri process forwards only
allowlisted authenticated IPC commands and renders authoritative snapshots. Keep
Windows UI Automation on its dedicated MTA thread and macOS AX objects on a
native runloop thread; exchange owned snapshots rather than unsafe cross-thread
native handles. Native identities require their own versioned contract and must
never stand in for browser documents or website origins.

The reference POC is read-only, Local only and cloud/capture disabled by default.
Its proposed native IPC limits (256 KiB, 200 controls, nesting eight, two-second
read deadline and 15-second heartbeat) are separate from current browser/API
contracts and safety budgets. Preserve user/session-scoped ACLs or socket modes,
peer validation, token handshake, bounded frames and replay/sequence fencing.
Do not add automatic clicks, typing, elevation, hidden capture or a permissive
localhost control endpoint. The example desktop proposal endpoint is a design
placeholder, not an existing Fastify route. Later account/inference/credit reuse
must verify the actual authenticated native contract first.

Proposed reference workflows are Settings Display(s), Settings Bluetooth without
toggling it, and VS Code `Editor: Font Size`, on Windows 11 and macOS 14+ where
supported. A target must come from the real third-party application's accessible
tree. Rebind on focus/window/display changes, respect secure surfaces, and verify
arrival independently after manual user interaction. UI closure must preserve
the agent; overlays either have an independent native host or explicitly suspend
until shell reconnection. Mixed DPI, Retina, negative monitor origins and macOS
Spaces require native evidence, not a successful cross-compilation or browser CI.

Apply the repository's stricter privacy projection to native titles and labels:
potentially user-generated content remains private, not automatic log/cloud data.
Keep raw values, goals, screenshots and native handles out of diagnostics. The
shared scorecard requires both operating systems' functional gates before a
winner or total score, matched hardware/features, five warm-ups, at least 30 timed
interactions and five-minute idle sampling including all helper/webview processes.
Missing native runs remain BLOCKED or NOT TESTED, never inferred passes.

The Avalonia implementation already exists in another local repository. The user
explicitly excluded it from this work: do not inspect, modify, build, migrate or
merge that checkout. Do not create a Tauri prototype in this repository or mark
#54 complete. Future desktop implementation remains in its separate plan and
workspace; the backend roadmap prepares contracts and feasibility only.

On November 7, 2026, the user resumed the roadmap after the merge of #87 and
PR #90's optional account introduction. #61 is complete through PR #91, including
retained plan preference, verified development Free enrollment and separate
processing consent. The user then authorized at least the next three tickets:
#45 security/lifecycle, #46 portable deployment profiles and #47 scaling/resilience,
in that order after each predecessor's acceptance evidence. The existing zero-spend decision, deferred
#43 quality comparison, excluded #54 desktop implementation and separate
deployment/release authorizations still apply. Do not infer production cloud
availability or paid checkout from an account session or plan selection.

On 2026-11-05 the user authorized [#87](https://github.com/Sammieblz/tholi/issues/87):
macOS Chrome/Firefox compatibility, customer-funded provider connections and private
navigation learning. This follows the completed #60 account workspace and replaces
the earlier stop-after-#60 instruction only for this bounded feature. Implement
native Mac coverage first, then provider/admission work, private knowledge and the
website/extension integration. First-run onboarding #61 and the later production,
commercial and release gates remain separate. No paid resources or external model
calls are authorized.

The earlier authorization covered remaining backend, cloud and website
roadmap work while excluding desktop implementation. Its architecture boundaries
continue to apply to this bounded addition. This is an execution-scope
amendment, not a new implementation or validation claim. The adopted ADR and its
dated evidence retain their historical meaning; current capability and acceptance
evidence belongs to each subsequent issue and pull request.

- [#54](https://github.com/Sammieblz/tholi/issues/54) is deferred to a separate
  desktop plan. Keep it open and outside this execution scope. Do not implement
  an OS agent, native observation/action driver, desktop installer or native
  updater as part of this backend track.
- [#53](https://github.com/Sammieblz/tholi/issues/53) remains in scope for
  feasibility, architecture and versioned client/service contracts only. Define
  authenticated IPC, permission, identity, policy, data and usage boundaries so a
  later desktop client can reuse the backend. A reviewed specification does not
  certify an implemented desktop client or native permissions.
- [#55](https://github.com/Sammieblz/tholi/issues/55) follows #53 for backend and
  browser enterprise controls, rather than waiting for the excluded #54
  prototype. Extend existing organization/workspace identity, roles, cloud-use
  and application policy, audit/export, retention and deployment-policy owners.
  Enforce supported controls in the API and current browser clients; describe
  future native-device and update behavior as contracts with implementation and
  conformance evidence deferred to the desktop plan.
- [#56](https://github.com/Sammieblz/tholi/issues/56) and
  [#57](https://github.com/Sammieblz/tholi/issues/57) continue after the scoped
  enterprise milestone. Their browser/shared-service model and research work
  does not authorize a desktop prototype. Native identifiers remain separately
  versioned and must never masquerade as browser document identities.

The matching GitHub dependencies and scope notes must record this amendment.
Customer evidence, approved data, cost controls, independent outcome verification
and each milestone's deployment/release gates remain required. The server never
acquires an active browser or future native journey or action authority.

### macOS, BYOK and private learning decisions

- Validate the existing Chrome and Firefox extension targets on native Apple
  Silicon and Intel, using macOS 15 and 26 and standard free public-repository
  runners. Preserve Windows, current browser minimums, native document identity,
  host grants, masking and safety budgets. The user reported an interface that
  opens but cannot guide; versions and error text are unknown. Record demonstrated
  failures rather than assuming an Apple Silicon or model cause. Native store,
  permission and screen-reader checks require their own observed evidence.
- Extend shared browser discovery and owned-process cleanup. Add content-free
  host/worker/model/storage/perception failure stages and visible recovery through
  existing lifecycle owners. Do not create a separate Mac engine or desktop app.
- Signed-in users may store one encrypted connection per provider/account for
  OpenAI, Anthropic and OpenRouter. Use a dedicated versioned encryption keyring,
  account/provider/connection-bound authenticated encryption and metadata-only
  responses. Saving a key makes no provider request. Keys never reach content
  scripts, extension storage, prompts, logs or exports. Removal deletes Tholi's
  credential; it does not revoke the provider's actual key.
- Extend the current model boundary with OpenAI Responses, Anthropic Messages and
  OpenRouter Chat Completions. The initial curated catalog is `gpt-5.6-terra`,
  `claude-sonnet-5-5` and `anthropic/claude-sonnet-5.5`. Pin OpenRouter to the
  approved Anthropic upstream, deny data collection, require supported parameters
  and disable fallback. Reject arbitrary endpoints and unlisted models. Managed
  Gemini keeps its existing gates and remains disabled.
- Customer-funded requests use the existing admission, request/usage ledger and
  uncertainty fences without managed-credit charges or paid enrollment. Separate
  customer cost from Tholi liability. Canonical usage v2 includes reasoning once
  in total output, with nullable cache/reasoning details. Preserve old policy and
  usage records. Initial development limits remain six generations per 24 hours,
  two per minute, one foreground request, two generations per journey and the
  existing input/output/image budgets. These are not commercial promises.
- Bind the exact connection revision, provider/model/routing policy and retrieval
  snapshot to each request. Recheck scope and consent before dispatch and response
  release; never silently retry or substitute a key/provider/model after a failure.
- Keep the four saved artifact kinds. Introduce an explicitly negotiated
  `site_knowledge` schema v2 view using new migrations, distinct cursor/cache/sync
  epochs and new graph UUIDs. Old static records remain unchanged. Extend existing
  quotas, exports, private-file validation, tombstones and account cleanup.
- Private learning is separately opt-in per account/workspace/site. Once approved,
  automatically persist only bounded sanitized structural evidence and verified
  ordinary outcomes. Provide pause, inspect, forget and delete controls. Local
  mode stops cloud navigation retrieval, inference and learning transmission.
- Bound each graph to one origin/normalization version, eight states, 48 controls,
  16 verified edges and 16 KiB including metadata. Exclude paths, queries, goals,
  field values, selectors, pixels, geometry, credentials and native identifiers.
  Omit ambiguous/user-generated labels. A click or proposed action is not verified
  evidence. Never store final consequential submissions as reusable action edges.
- Reuse PostgreSQL, BM25 and existing local semantic ranking without a paid
  embedding service or another database. Filter by current scope, origin, schema,
  deletion and freshness before ranking; return at most five bundles and 6 KiB
  within the existing context budget. Fresh perception takes priority. Retain at
  most 90 days and consider shortcuts only within 30 days with matching structure.
- Rebind every route hint against current native controls and independently verify
  outcomes. Measure calls/tokens per completed task as well as completion and stale
  route rejection. Uploaded history stays private and untrusted; this is stored
  knowledge improvement, not model training or a community corpus.
- Develop with local HTTP provider fixtures and zero external model calls. Follow
  local commit, push, then PR review with the complete deterministic CI gate.
  Keep versions unchanged during preparation. Deployment, packaging, store updates
  and archive changes need their separate authorization and release certification.

## Goals and ownership

The cloud service should improve page perception and navigation without forcing larger models onto every user's device. Gemini is the first planned remote model adapter. Model identifiers, regions, credentials and budgets remain configuration, with evaluation gates before release. There is no promise that one model understands every web application.

The service supports the extension, the existing website and a future desktop client. It owns accounts, authorized cloud records, metering and backend proposals. It never owns the active browser journey or executes operating-system actions.

| Owner                                                                         | Current responsibility retained                                                | Planned extension                                                                         |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Background `worker-runtime.ts`, `session-service.ts` and `journey-service.ts` | Shared pinned state, session lifecycle and journey planning; reject stale work | Opt-in cloud requests and local validation of returned proposals                          |
| Content runtime and platform adapters                                         | Observe, bind, request granted capture and verify outcomes                     | Produce bounded, masked observations for an explicitly selected cloud mode                |
| `apps/extension/src/platform/backend-client.ts`                               | Private-API transport, consent and local fallback                              | Explicit service capability negotiation and authenticated transport                       |
| `packages/navigation-core` and shared contracts                               | Navigation semantics, privacy transformations and result validation            | Versioned cloud observation/proposal contracts with target identity preserved             |
| `apps/api/src/server.ts` and `cli.ts`                                         | Existing Fastify and legacy launch owners                                      | Profile composition and scoped route modules within the same API application              |
| `apps/api/src/storage.ts`                                                     | Single-owner SQLite navigation storage                                         | Retained legacy adapter; separate PostgreSQL repositories for service data                |
| `apps/api` independent worker entrypoint, added later                         | No durable worker exists today                                                 | Reuse application services for leased background jobs                                     |
| `apps/web` at tholi.io                                                        | Account-free public site, help and isolated practice                           | Real sign-up, sign-in, onboarding, account, saved-data, credit and subscription workspace |
| Future desktop client                                                         | Not implemented                                                                | Local native permissions, observation, action review and independent outcome verification |

Keep generated `cli.js`, `server.js`, `inference.js` and `ocr.js` entrypoint names and existing stored identifiers. Add the durable worker through the existing build owner when its ticket requires it. Current inference/OCR worker threads perform CPU work inside the API lifetime; they are not the new durable-job process.

## Capability matrix

| Capability                     | Local extension                | Legacy private API                        | Authenticated service, local/VM/cloud                                               |
| ------------------------------ | ------------------------------ | ----------------------------------------- | ----------------------------------------------------------------------------------- |
| Tholi account                  | None                           | None; one owner's shared bearer           | Validated identity and revocable sessions                                           |
| Navigation processing          | Bundled local models           | Existing local NLP/OCR                    | Gemini adapter initially; deterministic fake for development                        |
| Data ownership and persistence | Browser-local                  | Owner's SQLite and derived files          | Explicitly saved account/workspace records in PostgreSQL and private object storage |
| Upload behavior                | No service upload              | Existing explicit private-backend consent | Purpose-specific cloud consent; no automatic local import or sync                   |
| Plans and credits              | No cloud credits               | No hosted plan authority                  | Limited Free Cloud and paid tiers use one authoritative credit ledger               |
| Journey or native actions      | Client authority               | Client authority                          | Client authority; server returns proposals only                                     |
| Durable jobs                   | None                           | None                                      | PostgreSQL-backed outbox, leases and independent worker                             |
| Development network cost       | Offline after assets installed | Offline after assets installed            | Default fake model, local OIDC, mail capture and local storage; live Gemini opt-in  |

Free Cloud requires sign-in and strict usage limits. Selecting a paid tier can record onboarding intent before payments exist; paid access is enabled only after the later verified billing milestone. There is no checkout for Local or Free Cloud. Exhausting credits blocks new billable inference, not authorized account access, reading saved data, export or deletion.

## Application structure and dependency direction

Extend `apps/api`; do not build a second API, duplicate route engine or generic backend framework. Separate its composition roots from application services during [#26](https://github.com/Sammieblz/tholi/issues/26). Fastify route plugins own HTTP validation and presentation; application services own use cases; adapters implement the ports below. Application services import neither Fastify request objects nor cloud SDK types. Fastify's [encapsulation model](https://fastify.dev/docs/latest/Reference/Encapsulation/) supports scoped route hooks and dependencies.

```mermaid
flowchart TB
  Clients[Website, extension and future desktop] --> Edge[TLS proxy or API gateway]
  Edge --> HTTP[Fastify route modules]
  HTTP --> Services[Application services]
  Worker[Independent durable-job worker] --> Services
  Services --> Ports[Identity, SQL, model, mail, storage, jobs and telemetry ports]
  Ports --> Adapters[Local or provider adapters]
  Adapters --> PG[(PostgreSQL)]
  Adapters --> External[OIDC, Gemini, mail and private objects]
  Legacy[Legacy private API profile] --> SQLite[(Existing SQLite)]
```

The diagram describes deployment dependencies, not permission to send all client data. Observation requests pass the consent and masking checks below before model access.

The API process handles bounded interactive requests. The worker process handles mail, exports, deletion, billing reconciliation, outbox delivery and approved aggregate analytics. Both reuse the same scoped services and adapters. Neither starts the other. A worker crash must not terminate HTTP; an API rollout must not discard committed jobs. The hosted profile must not eagerly load the bundled NLP/OCR workers when those capabilities are disabled. Avoid microservices, Redis and Kubernetes until a measured requirement justifies them.

### Port contracts

These are behavioral boundaries for later typed implementations, not a request to add empty interfaces now. Extend the existing navigation ports where their semantics match; `KnowledgeStore` is a navigation store, not a repository for identities, payments and every other domain.

Every protected operation receives a server-created context: internal actor ID, authorized workspace scope, session or service identity, request ID, deadline and cancellation signal. Unauthenticated routes use a distinct public context with narrowly defined capabilities. A client-supplied account/workspace ID selects a resource; it never grants access.

| Boundary        | Inputs and outputs                                                                                                       | Required behavior                                                                                                                                                                                                                    |
| --------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| HTTP            | Validated versioned request to application command/query; validated response or stable error                             | Exact origin policy, request/body limits, correlation, authentication, authorization and capability checks before expensive work; no provider payload leakage                                                                        |
| Identity        | Validated authorization result/session to stable internal principal; session creation, rotation and revocation           | Map `(issuer, subject)` to an internal account ID; verify cryptographic signatures with allowed algorithms and issuer-bound trusted keys, issuer/audience/expiry and flow binding; resolve current membership and session revocation |
| SQL             | Scope plus domain query/command, expected revision and transaction callback                                              | Parameterized queries, explicit ownership predicates, transactions, bounded pagination, concurrency checks and RLS defense; no unscoped default repository                                                                           |
| Model           | Sanitized observation and task, negotiated schema, budget, deadline and signal to typed proposal plus measured usage     | Allowlisted model/configuration, structured validation, output limits, cancellation, safety policy and uncertain-outcome reporting; no arbitrary tool execution                                                                      |
| Mail            | Approved template, authorized recipient reference, limited fields and deduplication key to delivery receipt/status       | Worker delivery, no arbitrary HTML relay, bounded retries; redact addresses/content from routine telemetry                                                                                                                           |
| Private storage | Scoped artifact ID, allowlisted type, size/checksum, expiry to stored-object metadata or short-lived authorized transfer | Private objects, generated keys, path containment locally, upload validation/quarantine and deletion; never trust a client object key                                                                                                |
| Jobs            | Versioned kind, scoped record references, idempotency key and schedule to durable job ID/status                          | Atomic enqueue/outbox with domain transaction, bounded claims, leases, attempts, dead-letter state and revalidated scope before execution                                                                                            |
| Observability   | Sanitized event/span/metric/audit record to structured sink                                                              | OpenTelemetry-compatible adapter, bounded cardinality, retention controls and redaction; audit and financial records have separate integrity requirements                                                                            |

Provider SDKs, SQL driver clients, SMTP transport, filesystem/object APIs and secret-manager clients stay in adapters and composition roots. Configuration selects adapters; it must not change a use case's authorization, deletion or credit rules. Missing service credentials fail closed rather than falling back to a legacy shared bearer or demo account.

### HTTP and model service contracts

Retain existing `/v1` and `/v2` private endpoints and their schemas. Reserve a distinct `/api/v1` service namespace for authenticated account, workspace, saved-data, consent, usage/credits and navigation operations. The exact OpenAPI paths and schemas are implemented in [#29](https://github.com/Sammieblz/tholi/issues/29), with a capability/version handshake before clients send observations. A service URL is never inferred from an arbitrary website or model reply.

The existing navigation result schema fixes `activity.llmCalls` to zero. Do not return Gemini work as a legacy result or silently widen that contract. Introduce an explicitly negotiated cloud envelope in the existing shared contract owner and update each client validator deliberately. Preserve v1/v2 compatibility tests and private-backend fallback semantics.

The independently versioned [ephemeral navigation contract](../architecture/navigation-contracts.md)
implements the schema boundary for #36. Its OpenAPI components describe future
navigation payloads; no decision route or cloud capability is enabled by them.
Its [validation record](../development/testing/navigation-contracts-validation.md)
tracks the current milestone separately from inference and masked-capture work.

The new inference contract must carry:

1. An opaque request ID and idempotency key, client kind and supported contract version.
2. Browser-native document/frame identity plus request, observation and context revisions, or a separately discriminated desktop target. Images and visual evidence also retain the existing `journeyId`, `captureId` and `viewportRevision` visual stamp. Reject mismatched captures/viewports as well as stale documents. A URL is context, not document identity.
3. A bounded, privacy-filtered structural observation with visible controls, layout geometry/viewport, focused target and allowed semantic context. A masked image is optional and separately consented. Browser chrome, other windows and inaccessible content are unavailable unless a future client has explicitly granted capture capability.
4. A parameterized goal, consent version and selected authorized scope. Identity and entitlements are derived server-side.
5. A response discriminated as proposal, clarification, unsupported or error; echoed identity/revision stamps, grounded evidence references, expiry and measured usage/reservation status. Proposal text and model confidence never establish completion.

The client rejects stale, ungrounded or unsupported proposals, binds targets against the live page, retains consequential-action review and verifies resulting evidence independently. Treat website/model text as untrusted data. No instruction in a page can grant a new host permission, change policy, reveal secrets or authorize a payment.

Interactive inference remains request-bound and ephemeral. Do not enqueue raw page projections or screenshots for durable retries. Send a fresh full projection on cache miss; any later delta cache is scoped by principal, session and native target identity, bounded by size/TTL, and dispensable for correctness. The private API's existing process-local cache and work queue are not tenant-safe cloud caches or fair multi-user queues.

Use a stable error envelope with code, safe message, request ID and retry classification. Distinguish invalid/unsupported contracts, unauthenticated, forbidden or consent revoked, revision conflict, payload too large, quota/rate limited, deadline/cancelled and provider unavailable/uncertain outcomes. Preserve HTTP status semantics, use `Retry-After` for temporary admission limits and never expose tokens, SQL or raw provider responses. Mutations support scoped idempotency and optimistic revisions; bind each key to its command version and canonical payload hash, and reject conflicting reuse. Error details must not reveal another tenant's existence.

## Accounts, sessions and client reuse

The published local extension remains account-free. Milestone #30 extends the existing website account owners with real, optionally configured identity; it does not restore browser-stored mock identities. Cloud navigation, saved-data management and commercial plans remain their later milestones. See the [identity implementation and configuration](../development/service-identity.md).

### Identity and website sessions

Use OIDC authorization code flow with PKCE. The identity adapter verifies signatures against issuer-bound trusted keys, enforces an algorithm allowlist and handles bounded key caching/rotation; unknown keys or failed verification deny access. Run a local OIDC provider for development; Keycloak is the reference container, not a required hosted identity vendor. A hosted OIDC provider, including Firebase through a suitable adapter if selected later, must preserve the same internal identity and session contracts. Never derive a stable account ID from email alone. Account linking requires explicit authenticated proof; changing email does not change ownership.

For the website, use server-managed opaque sessions. The API completes the bound identity-provider callback and discards upstream access, refresh and ID tokens after verification. There is no delegated provider API access in #30. PostgreSQL retains only service credential hashes, identity/session metadata and short-lived sealed flow secrets. The website uses a host-only `Secure`, `HttpOnly`, `__Host-` session cookie with `SameSite=Lax`; its opaque BFF session lasts at most twelve hours. Native service access lasts five minutes by default, with rotation inside the same bounded session family. Use `tholi.io` plus a same-site API hostname, or a reverse proxy exposing the API beneath the website origin. Do not assume cross-site third-party cookies will work. Local development uses matching loopback website/API hosts and an explicit development cookie policy, never a production downgrade.

Tholi logout/revocation is immediate at the application session boundary. It does not silently end the provider's browser SSO session. Signed issuer-bound backchannel logout revokes matching provider sessions; ending provider SSO interactively uses its registered logout flow and may require confirmation. Future delegated provider access would require a separate reviewed credential-retention policy.

Cross-origin credentialed API access allows only configured exact website origins, with `Vary: Origin`; never wildcard origins with credentials. State-changing cookie requests require an Origin check and a session-bound CSRF token. Logout is a protected mutation, revokes the server session and expires the cookie. Successful refresh rotates credentials while preserving the valid session; refresh replay/compromise, account suspension, security-relevant identity events and device sign-out revoke affected sessions. The implementation must check session validity for protected operations, including long-running job execution. Authentication pages fail clearly if required cookies cannot be used. No tokens in localStorage or URLs.

Extension and future native clients use registered client-specific authorization code/PKCE callbacks or a single-use, short-lived broker exchange bound to the initiating client and verifier. Validate state, nonce, issuer, audience, redirect URI and expiry. Never accept arbitrary redirect URLs or tokens from untrusted window messages. Use short-lived service access tokens with server session checks, rotating refresh tokens with replay detection, and protected extension/native credential storage. Refresh replay revokes the token family. See [OAuth Security BCP, RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html). Chrome, Firefox and desktop transports are separate platform adapters over the same service contracts.

### Plans, credits and onboarding

The extension's first-run choice has three clear modes:

1. **Local:** no Tholi account, no cloud credits and no automatic service upload. Continue to the regular local interface.
2. **Free Cloud:** open tholi.io for real sign-up/sign-in, explain transmission and limits, then return through a bound client exchange after consent. No payment step.
3. **Paid cloud tiers:** the same account flow, with plan selection and later verified checkout where available. Show the authoritative allowance and cost policy before use.

Record mode selection separately from cookie preferences, website host access, private-backend consent, cloud inference consent, image transmission and saved-data import/sync. Consent is versioned and purpose-specific, recorded server-side where applicable and checked again when sending data. Changing from Local never uploads its existing memory automatically. Revoking access stops new work; deletion is a separate operation with visible failure/retry status.

The website becomes the account workspace: profile/security/session management, authorized saved routes and other approved artifacts, explicit import/export/delete, usage/credit history and subscription management. API authorization applies equally to website, extension and desktop. Namespace cloud caches and pending requests/sync by account and workspace. On logout, account/workspace switch or revocation, stop pending work, discard stale responses and remove previous-scope cloud state without clearing unrelated Local data. The practice adapter stays isolated and cannot read or command an installed extension journey.

Use one versioned plan catalog ([#58](https://github.com/Sammieblz/tholi/issues/58)), one integer credit ledger with reservations and settlement ([#44](https://github.com/Sammieblz/tholi/issues/44)), and billing reconciliation ([#50](https://github.com/Sammieblz/tholi/issues/50)). The client displays server balances; it cannot grant itself credits or entitlements. Define unit conversion, rounding, grant expiry and refund policy in those tickets, without inventing prices here. Duplicate requests, provider retries and webhook replay must not double-charge or double-grant.

Reserve a bounded maximum charge transactionally before a model call. Release unused reservation and settle measured usage afterward in another short transaction. If a timeout leaves provider completion uncertain, retain a reconcilable state with a bounded expiry policy, not an automatic fresh billable retry. Do not hold a SQL transaction or connection across model, mail or object-store network calls.

## Data, privacy and PostgreSQL

Use PostgreSQL for service accounts, memberships, sessions, consent, typed saved-artifact metadata/revisions/tombstones, credit ledger/reservations, plan/billing state, jobs and outbox. Keep large approved export files and optional artifacts in private storage with database ownership metadata. Choose schema and driver in [#28](https://github.com/Sammieblz/tholi/issues/28); do not treat the SQLite schema as an account-aware migration target.

Create a personal workspace for each account. Foundational organization membership/roles and two-organization isolation belong to #31; later enterprise management surfaces belong to #55. Both use the same scope model. Server validation resolves the selected workspace and current membership/role for every operation. Account deletion must distinguish personally owned data from organizational records and financial retention obligations; organization ownership cannot be inferred from the deleting user's identity.

### SQL isolation and concurrency

- Include workspace ownership in keys, foreign keys and uniqueness constraints where appropriate; make cross-workspace references invalid.
- Use explicit scope predicates and authorization in repositories, with PostgreSQL RLS as defense in depth. Runtime roles must not be superusers, table owners or `BYPASSRLS`; use separate migration/admin roles. PostgreSQL documents [owner and privileged-role bypass behavior](https://www.postgresql.org/docs/current/ddl-rowsecurity.html).
- Set validated scope transaction-locally on the same checked-out connection; clear it through transaction completion. No session-global tenant settings or reliance on vendor-specific SQL identity functions. Design policies for the chosen pooled connection mode and test scope reuse across requests and jobs.
- Give worker handlers only their required domain capabilities. A narrowly privileged dispatcher may claim scoped job metadata across tenants; this does not authorize its handler to read arbitrary tenant data. Resolve scope and revocation again before work.
- Use bounded transactions, statement/lock/acquisition timeouts, indexed access paths and keyset pagination. Serialize ledger/reservation mutations with appropriate row locks or equivalent constraints. Retry only documented transient transaction conflicts within a bounded policy.

### Saved data and deletion

Reuse `structuralObservation`, `structuralKnowledge` and `parameterizedTask` privacy owners; enforce equivalent filtering again at the service boundary. Keep OCR masking, excluded fields, host grants and existing safe defaults, including masking editable fields and iframe pixels before image transmission. Cloud model transmission requires honest disclosure of the configured provider and purposes before opt-in. Provider retention/training terms, regions and subprocessors must be reviewed before enabling real users; adapter configuration alone does not establish compliance.

Only an allowlist of typed, user-approved cloud artifacts may persist. Do not silently copy a private-backend mirror, raw DOM, page text, task secrets, screenshots or window contents into saved cloud data. Inference projections/images stay in memory for the bounded request, are excluded from routine logs/traces and are not durable job payloads. Record minimal metering identifiers and usage, not raw prompts, by default.

Saved records use stable IDs, expected revisions and tombstones. Explicit import/sync must validate ownership and schema, resolve conflicts visibly and never resurrect deleted data from a stale client. Export and deletion are scoped, idempotent jobs with status and retry visibility. Revoke affected sessions/access where appropriate; purge artifacts and derived indexes, propagate tombstones and expire transfer URLs. Document legal retention exceptions and configured backup expiry before launch. A restore must reapply deletion records before serving restored data.

Private storage uses generated tenant-bound keys. Authorize each upload/download, limit type and bytes, verify checksum, quarantine unsafe uploads, and issue short-lived transfers only after scope checks. Public CDN assets and private account artifacts use separate storage policies. A signed URL remains a time-limited bearer capability and must not enter analytics or logs.

## Durable jobs and background execution

Adopt a PostgreSQL-backed queue and transactional outbox initially, sharing the service database but using explicit tables and bounded queries. This avoids requiring a second stateful system for the first deployment. Workers atomically claim a bounded batch with leases; [`FOR UPDATE SKIP LOCKED`](https://www.postgresql.org/docs/current/sql-select.html#SQL-FOR-UPDATE-SHARE) is suitable for queue claims, not general consistent reads.

Delivery is at least once. Handlers must use a scoped deduplication key and durable effect state, with idempotent database mutations and provider idempotency where supported. A crash after an external effect but before recording completion can leave an uncertain outcome; SMTP cannot guarantee exactly-once delivery. Record that uncertainty and apply bounded reconciliation or operator/retry policy instead of assuming a resend is harmless. See [SMTP failure and duplicate-delivery semantics](https://www.rfc-editor.org/rfc/rfc5321.html#section-6.1).

Acknowledge only after the result commits. Bound attempts, backoff with jitter, lease renewal, visibility timeout and dead-letter review. Worker termination leaves work reclaimable after the lease expires. Cancellation/revocation prevents further effects where possible; it cannot retract an already delivered email or provider request.

Payloads contain a versioned job kind and authorized record references, not access tokens, raw browsing data or arbitrary code/URLs. Re-fetch the current record, membership and consent. Use an explicit service capability for necessary post-account-deletion cleanup rather than bypassing authorization generally. Scheduler adapters enqueue the same job kinds; edge cron or Google scheduling must not implement another business workflow. Aggregate analytics is a consent-aware, minimized job, not browser-event surveillance.

## Deployment profiles and edge responsibilities

Implementation for #46 keeps the [standalone VM profile](../../infra/vm/README.md),
[prepared Google infrastructure](../../infra/google/README.md) and shared
[capacity allocation](../../infra/capacity.json) outside application services.
The [portability validation record](../development/testing/deployment-portability-validation.md)
distinguishes actual local/VM image, migration and restore checks from mocked
Google planning. Google provisioning and workload startup default off. Real
cloud identity, support transports, DNS/TLS and managed recovery still require
their separate execution and release gates.

All service profiles use the same OCI API/worker artifacts and domain contracts, immutable image references, validated configuration and a one-shot migration command. Production migrations are serialized through the deployment process, never raced by every replica. The legacy profile remains a separate launch selection; a service deployment cannot silently open its endpoints with a shared bearer.

| Concern                 | Local Compose                                     | VM/self-hosted                                                        | Google managed profile                                                  |
| ----------------------- | ------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| HTTP and durable worker | Separate containers/commands                      | Same images under Compose or a supervised equivalent                  | Cloud Run API service and separate Cloud Run worker pool                |
| Database                | PostgreSQL volume, private container network      | PostgreSQL private endpoint or supervised local database with backups | Cloud SQL for PostgreSQL through a constrained connection adapter       |
| Identity                | Local OIDC reference provider                     | Production-configured OIDC provider, self-hosted or external          | Configured OIDC adapter; provider choice independent of Google runtime  |
| Model                   | Deterministic fake by default; opt-in real Gemini | Same adapter configuration                                            | Gemini adapter with restricted workload identity/credentials            |
| Mail                    | Local SMTP capture                                | SMTP transport or provider adapter                                    | Same mail port with configured transport                                |
| Private objects         | Mounted private filesystem volume                 | Private durable filesystem or object adapter                          | Private Google Cloud Storage adapter                                    |
| Secrets                 | Ignored local secret files/container secrets      | Restricted secret files or operator's secret service                  | Secret Manager/workload identity adapters                               |
| Telemetry               | Local structured output/optional OTLP collector   | OTLP collector and configured retention                               | OTLP/export adapters to selected monitoring sinks                       |
| Ingress and public site | Local proxy and web dev server                    | TLS reverse proxy with exact origins                                  | TLS/gateway in front of API; existing Cloudflare website/CDN can remain |

Compose must run useful identity, scoped data, credit and job development without a paid cloud account. Pin supported images and provide health checks, migrations, seed/reset instructions and test-only identities in [#27](https://github.com/Sammieblz/tholi/issues/27). Test credentials never work in production. A live-model developer run is explicit, budget-capped and distinguishable from deterministic test evidence.

The VM profile needs durable volumes, firewall rules, restart supervision, TLS, encrypted off-host backups, restore drills and resource caps. PostgreSQL, internal identity administration and telemetry collectors are not public application endpoints. A single-VM pilot is not a high-availability claim. The same profile can run on a Google VM if managed services are not yet justified.

For the managed profile, the API listens on the platform-provided port and is stateless between requests. Durable worker polling requires an execution environment with continuous CPU. Cloud Run worker pools provide that, but [do not autoscale automatically and are billed while running, including idle time](https://docs.cloud.google.com/run/docs/container-contract#worker-pools). Start with a configured instance count and scale deliberately against job age and database/provider budgets. Do not put a background polling loop in an ordinary request-throttled HTTP container.

Use [production OIDC-provider configuration](https://www.keycloak.org/server/containers) rather than a local development startup mode for self-hosted identity. Cloud SQL connections remain bounded [application pools](https://docs.cloud.google.com/sql/docs/postgres/manage-connections), even when a cloud connector handles transport. Exact region, database size, identity vendor, model version and commercial budgets are deployment decisions for their tickets. No Google-only dependency is allowed in application services.

### Gateway, CDN and optional edge functions

The implemented portable delivery policy and local/VM references are maintained
in [gateway, CDN and TLS delivery](../development/service-delivery.md). That
record distinguishes application protection from operator-owned hosted ingress,
and explicitly defers edge functions until a transport constraint needs one.

The public website/assets can remain on Cloudflare. Cache immutable public assets by content/version. Never cache authenticated APIs, session callbacks, private exports, credit balances or personal HTML at the CDN; use explicit private/no-store policies and cache keys for public content only.

The gateway handles TLS, trusted proxy headers, coarse IP/request/body limits, routing and platform DDoS protections. The API still validates credentials, session state, scopes, consent, payloads, quotas and idempotency. Restrict direct-origin access where possible; correctly validate proxy chains so client-supplied forwarding headers cannot spoof identity or bypass limits. Forward cancellation and preserve raw webhook bytes for signature verification.

Edge functions are optional transport adapters for redirect/routing or authenticated scheduling/webhook forwarding. They do not own a second auth system, credit ledger, SQL business logic or model orchestration. Workflows call the same API services or enqueue the same authorized job kinds. Model/provider credentials never ship in web assets, extension packages or edge-readable client configuration.

### Secrets and outbound trust

Use separate development, test and production secrets and least-privilege credentials per API, worker, migration and adapter role. Inject them at runtime and support rotation without committing values. Restrict object buckets, database access and model permissions to their required resources. Minimize outbound hosts; user-supplied fetch URLs cannot become an open crawler, proxy or SSRF route. Any later retrieval adapter needs URL/scheme/DNS/private-address checks, redirect and byte/time limits, and explicit data policies.

Treat all observations, saved artifacts, provider responses and webhooks as untrusted. Validate schemas, MIME/type limits and signatures as applicable. Internal network placement or gateway validation never replaces application authorization. Admin/support operations use audited privileged flows; no universal developer impersonation token.

## Scaling, deadlines and connection budgets

The following are **initial design envelopes for later implementation and load testing**, not measured capacity or a production sizing recommendation. Configuration can lower them. Raising a limit requires reviewing the dependent database, provider, cost and latency budgets together.

| Resource                       | Initial envelope                                                                                                                      | Enforcement owner                                                              |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| API replicas and database pool | At most 4 replicas, pool max 8 each; no eager minimum                                                                                 | Deployment cap plus SQL adapter                                                |
| Durable workers and pool       | At most 2 replicas, pool max 4 each; 2 active handlers per replica                                                                    | Deployment cap, dispatcher and SQL adapter                                     |
| Interactive inference          | 4 active calls per API replica, 1 per account initially; reject excess rather than grow an unbounded queue                            | Process admission plus shared account/provider reservation limits              |
| Model concurrency              | At most 16 across the initial API envelope, or a lower provider/account quota                                                         | Shared admission/leases with expiry; deployment maximum is only an outer bound |
| SQL waits                      | Acquire 2 s, lock 1 s, ordinary statement 5 s, bounded transaction 10 s                                                               | SQL adapter and use-case-specific smaller deadlines                            |
| Interactive service deadline   | Provider budget 20 s within API 25 s, client 30 s and gateway at least 35 s                                                           | Shared new-service policy and propagated abort signal                          |
| New service observation        | Projected structure max 24,000 UTF-8 bytes; optional masked image max 2 MiB decoded and 4 megapixels; total encoded request max 4 MiB | Client, gateway, API and model adapter                                         |
| Worker shutdown                | Stop claiming immediately, drain/cancel within 8 s; recover unfinished leases                                                         | Worker runtime and job store                                                   |

Use checked units and encoded/decoded image validation. Reject over-limit inputs before model billing. Large export transfers use private storage rather than raising inference limits. Legacy v1/v2 limits and timeouts remain unchanged; do not accidentally certify them against this new envelope.

The current #47 implementation adds a separate transport envelope of 32 ordinary
requests per replica, eight per verified account and four reserved cancellation/health
requests. SQL acquisition waiting is bounded at four times each pool size. Existing
adapter defaults remain three seconds for acquisition, two for locks and five for
ordinary statements. Migration 16 adds finite shared ordinary/workspace/recovery job
backlogs. See the [service resilience record](../development/testing/service-resilience-validation.md)
for exact implemented limits, controlled local load measurements and validation
status. These controls do not establish hosted sizing or live-provider capacity.

For a design example with database `max_connections = 100`, allocate API `4 × 8 = 32`, workers `2 × 4 = 8`, OIDC `10`, migrations `2`, and operations/monitoring `8`: **60 steady connections**. Reserve **16** for deployment overlap and **24** for database/emergency headroom. The bound is `32 + 8 + 10 + 2 + 8 + 16 + 24 = 100`. If the identity provider uses another database instance, budget that instance separately; it does not grant permission to consume this reserve elsewhere.

Deployment validation must account for every consumer, extra API/worker pools, blue/green overlap and database-reserved slots before scaling. During overlap, admission remains shared and the combined provider/model cap remains 16. If a rollout exceeds the connection allocation, reduce surge or steady replicas first. Configure pool acquisition/idle/lifetime limits and observe actual usage. A connection pooler is optional when measured need appears; transaction-local scope and prepared-statement compatibility must be verified before enabling it. Do not estimate safe capacity from a generic per-connection RAM formula.

Shared account quotas, idempotency and credit reservations survive restarts; process-local counters are only a coarse guard. Retries use the same logical operation key, bounded attempts/backoff and deadlines. An aborted client or stale observation cancels downstream work where possible, without claiming that a provider already executing was cancelled or unbilled. Expired reservations/leases enter deterministic reconciliation. Bulk jobs have separate priority/capacity so exports cannot starve interactive work.

Readiness fails when required configuration, schema compatibility or core dependencies are unusable; liveness checks process health without exposing secrets or forcing a paid model call. Drain readiness before shutdown, stop accepting work, propagate aborts and close resources. The 8 s drain fits the documented [Cloud Run 10 s termination window](https://docs.cloud.google.com/run/docs/container-contract#instance-shutdown); longer jobs rely on committed state and leases rather than an assumed long grace period.

## Operations and compatibility strategy

Record service health, latency, sanitized failure classes, queue age/attempts, SQL pool waits, model usage/cost and credit reconciliation. Keep browser telemetry opt-in as required by the existing consent owner; infrastructure operational metrics do not justify collecting browsing history. Do not log raw goals, page text/images, credentials, signed URLs, email bodies or payment data. Audit security-sensitive mutations with minimal actor/scope/action/outcome records and access-controlled retention. Provider operation IDs and usage totals support billing reconciliation without raw prompt logging.

Before production, set retention schedules, recovery objectives, alert thresholds and operator runbooks; measure them in restore/failure drills. Back up PostgreSQL, approved object artifacts and necessary identity state consistently. Encrypt backups and test restoration and deletion replay. Use expand/contract migrations with explicit schema compatibility and roll-forward/rollback instructions; an old image may not run against every new schema. Never copy production user data into local seed fixtures.

### Migration stages

On October 31, 2026 the user authorized deferring the live evaluation in #43
and continuing offline after the tested preparation in PR #82. Keep #43 open
with its measured acceptance unperformed. Implement #44 and the subsequent
sequence using fake inference and local PostgreSQL. The measured quality decision
remains required before invited beta, commercial live validation or cloud release
(#49, #51 and #52). This exception does not authorize provider calls, paid resources,
deployment or publication. Desktop implementation #54 remains deferred.

1. **Adopt this record:** review decision, capabilities, ports, trust and budgets; keep runtime and baseline bytes unchanged.
2. **Separate runtime and add local profile:** implement #26 and #27 in sequence. Legacy tests must prove the private profile still starts and works; local service tests use a fake model and real local identity/database adapters.
3. **Add service foundations:** PostgreSQL #28, versioned API #29, identity #30, authorization/consent #31 and durable jobs #32. Require cross-tenant, session/revocation, pool-reuse and retry/idempotency evidence before exposing service data.
4. **Add perception/model and product flows:** follow the roadmap's dependent tickets, using #24's frozen comparison protocol. Cloud observation contracts, masking, model evaluation and credit enforcement precede enabling cloud navigation for real accounts.
5. **Add account workspace and plans:** #58 through #61 extend existing website/client owners after their listed dependencies. #44 owns credit accounting and #50 owns verified billing. The [product catalog](../development/service-plans.md) keeps paid prices and production allowances unset; explicit development Free enrollment uses the existing ledger. Plan intent can exist earlier; paid entitlement cannot.
6. **Deploy and expand:** use the later deployment/security/release gates. Desktop uses the same account/data/metering APIs but a separately versioned native observation/action adapter and local permission model.

No automatic SQLite-to-PostgreSQL migration is authorized. Existing private API URLs, `NAVIGATOR_*` configuration, `.navigator-api/connection.json`, database paths, bearer semantics, exact extension-origin CORS and v1/v2 behavior remain intact. The current private CORS policy does not authorize tholi.io account requests. Service sessions cannot authenticate a private profile, and private shared tokens cannot authenticate hosted accounts. Selecting the service requires explicit configuration and negotiated capability; there is no silent mode upgrade.

Only explicit, validated imports copy allowlisted local data into an authenticated workspace. Local data remains usable if the service is unavailable or credits are exhausted; fallback must be visible and must not silently transfer cloud-only data or change safety guarantees. Server deletion and local forgetting remain separately acknowledged operations.

### Alternatives and consequences

- **Keep only the single-owner API:** simplest today, but insufficient for account isolation, durable billing/jobs and hosted reuse. Retain it as a supported profile.
- **Use a provider's BaaS as the application boundary:** would couple identity, storage and authorization semantics to that platform. Prefer portable application contracts and PostgreSQL; managed infrastructure remains an adapter choice.
- **Start with microservices and a separate queue broker:** increases deployment and transaction complexity for one developer. Defer until measurements justify separation; the independent worker already isolates durable execution.
- **Make the server an autonomous browser/OS agent:** violates local permission, journey and outcome ownership. Keep remote proposals and local verification.

The adopted design adds identity, database operations, metering and consent complexity. Deterministic local adapters reduce development cost but cannot certify live Gemini quality, provider billing, native permissions or production scalability. Cloud SDK portability does not eliminate provider-specific deployment operations or data-processing review.

## Acceptance and validation record

| Issue #25 acceptance                                                         | Evidence owner in this record                                    | Implementation validation still required                                                |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Modular Fastify, independent worker, PostgreSQL; legacy preserved            | Application structure, capability matrix and migration stages    | Runtime separation, real PostgreSQL/worker integration and legacy compatibility tickets |
| HTTP, identity, SQL, model, mail, storage, jobs and observability boundaries | Port contracts, HTTP/model contracts and account/session design  | Typed contracts and adapter conformance tests in their owning tickets                   |
| Local, VM and Google profiles, edge, secrets, trust and budgets              | Deployment profiles, gateway/outbound trust and resource budgets | Container bring-up, restore/failure/load tests and deployment authorization             |
| Browser/desktop reuse without remote action authority                        | Goals/ownership and proposal validation                          | Browser stale-result/safety regressions and later native client evidence                |
| Account, saved data, three modes and cloud credits                           | Accounts/onboarding, data lifecycle and roadmap migration        | Real identity/account UI, consent, ledger, sync and billing tickets                     |

Review uses the existing API/storage/contracts, browser transport and journey owner, website routing and roadmap dependencies. PostgreSQL guidance applied from the installed `supabase-postgres-best-practices` skill: bounded connection pools, least-privilege runtime roles, RLS defense and queue claims. This is database guidance, not adoption of Supabase or its identity SQL functions. PostgreSQL's documented owner-bypass behavior and transaction-local scope take precedence over generic examples.

On 2026-10-28, independent agent reviews covered legacy compatibility and contract ownership, tenancy/auth/privacy, job failure behavior, deployment budgets and roadmap scope. Their concrete findings are incorporated in this record; adoption subsequently completed through PR #64. Local validation passed: Markdown formatting, 72 local documentation targets across the five changed files, unchanged extension/API and website version checks, and whitespace checks. No runtime tests or infrastructure experiments are claimed by those checks.

The existing deterministic `npm run test:ci` PR gate remains required through the normal contribution workflow; its actual result belongs in the PR. This document alone is not implementation evidence, human approval or release certification. Full certification is required before packaging under the repository's [testing policy](../development/testing/README.md); no archive or deployment is part of this change.

## Navigation and governed enterprise pilot, November 23, 2026

The approved expansion strengthens the existing Local extension and portable
backend together. It does not replace the journey owner, browser adapters,
account workspace, model ports, saved-data service or PostgreSQL queue.

### Adopted product choices

- Pilot GitHub repository creation and Jira work-item creation, with both
  configured organization workflows and open-ended navigation.
- Keep account-free personal Local guidance and existing consumer features.
  Organization content requires current online authorization; it is not an
  offline company-content cache.
- Author and administer through the website workspace. Capture workflow steps
  explicitly through the extension, with privacy preview before sharing.
- Ingest public documentation and explicitly approved company text, Markdown,
  HTML, text-bearing PDF and DOCX. Do not independently crawl authenticated apps.
  Encrypted or image-only PDFs need a visible unsupported/extraction status.
- Qualify optional stronger language ranking and vision together for 8 GB,
  CPU-capable computers. Preserve the packaged baseline and opt-in download.
- Run automated development with zero external model calls. Managed models,
  production deployment, publication and desktop implementation remain gated.

### Evidence and architecture

Public competitive research distinguishes inspected public code from vendor
claims and unknown internals. The retained research report is
`output/qa/rea-public-20261123/report.html`; it is research, not certification.
WalkMe informs bounded target repair and author feedback; Pendo informs governed
guides and separate goal metrics; Whatfix informs explicit target precision;
Userlane informs readiness-aware analytics. No proprietary implementation is
copied into product source.

Fresh authorized observations, documentary knowledge and verified navigation
history remain different evidence classes. Documents and imported guides are
untrusted hints, never native document identity, host permission or proof of
arrival. Private graph limits and the saved-data version negotiation remain
unchanged. Shared organization resources must not broaden actor-private saved
artifact policies.

Use the existing BM25, embeddings, structure discovery and OCR owners. Improve
bounded regions, incremental refresh, relevance, ambiguity and recovery before
promoting larger models. Benchmark quantized BGE-small and E5-small against
MiniLM, and the SDK's Paddle small pair against tiny. Pin actual revisions,
licenses, preprocessing and hashes before qualification. The verified OCR
default remains Tesseract. Paddle tiny is experimental and its
recorded initialization deadline failure remains a promotion blocker; comparing
Paddle variants cannot relabel that evidence or remove Tesseract's baseline.
Index identities include
the model and preprocessing version; changing models never deletes source data.
A pack is unavailable until both language and vision qualification pass.

Apply extraction, sitemap, deduplication, checkpoint and backpressure concepts
from the reviewed crawler projects through the existing API/worker. Keep one
PostgreSQL queue. Use public HTTP first and isolated Playwright rendering as
needed, with scope, robots, SSRF, size and execution limits. Convert PDF/DOCX in
an isolated bounded converter without external-resource access or active content.
No Firecrawl server, Python crawling stack, stealth dependency or proxy pool is
adopted by this scope. Their algorithms and licensing are research inputs.

Extend the existing Selenium native-browser harness and share scenario contracts
with Playwright. Test legacy markup and postbacks in current supported browsers.
Selenium is not an installed-extension dependency or a desktop/mobile adapter.

### Delivery and acceptance ledger

1. Reconcile scope, ownership and baseline evidence.
2. Improve perception and content-free stage diagnostics.
3. Improve ranking/recovery and qualify the optional model pack.
4. Add bounded document ingestion and authorized retrieval.
5. Add versioned organization workflows, capture, independent approval,
   publication/retirement and audited rollback.
6. Extend workspace UI, organization policy and outcome reporting.
7. Verify compatibility, isolation, lifecycle and pilot readiness.

For each reviewable change, search existing checks, retain distinct permanent
regressions, run focused checks and complete `test:ci`, then commit locally,
push and open a PR. Keep release versions unchanged. Full certification and
separate release authorization precede packaging or distribution.

Qualification compares verified completion, false arrival, stale-target rejection,
latency, memory, startup, calls and tokens per completed task. Preserve frozen
corpora and add separate holdouts. Browser/OS/architecture/build evidence stays
separate. Native permissions, screen readers, actual customer tasks and live
provider quality remain pending until performed. Neither this ledger nor fake
provider success closes #43 or authorizes invited beta or production promotion.

### Working baseline and evidence

The pilot starts from commit `6eaae18b`. Windows x64 development checks on
November 23 exercised the extension in Chrome and Firefox on a legacy widget,
a full reload, a blocked opaque postback and a granted same-origin frame.
The separate local stack run `tholi-smoke-mwu5ozms-237b5ea6` passed 28
checks with live Gemini disabled, including PostgreSQL approval and retrieval
checks. It tested the working tree and removed its disposable volumes.

The five-prompt Windows language calibration in
`output/qa/local-candidates/ranking-probe.json` used a 32 GiB host. It leaves
language and OCR qualification on 8 GB hardware open. The extension inspector
can export reviewed draft steps and the team workspace can import them. Live
delivery of approved organization guidance, verified outcome reports, durable
crawl checkpoints and the rendering fallback each require their own evidence.

The team workspace follows the project baseline UI and accessibility guidance
with labeled native form controls, status announcements and explicit import
actions. The new organization views still require focused checks across themes,
viewport widths and keyboard and assistive technology interactions.

### Completion work, November 30, 2026

PR #104 adds the team workspace and supervised outcome reporting. The follow-up
implementation extends the existing PostgreSQL queue with fenced documentation
checkpoints, source writes and resumable public imports. A separate internal
Playwright renderer handles JavaScript documentation through the same bounded
fetcher. Target authoring includes optional interface roles alongside semantic
labels and region constraints. The optional deterministic API model uses the
existing normalized BM25 ranking and ordinary-control eligibility checks.

Supervised outcome records are explicit administrator observations. Their
viewed, followed and independently checked result counts retain the workflow
publication revision. Browser verification continues to own automatic arrival.
The optional language and vision candidates remain unpromoted until the
hardware qualification passes.

Current results and remaining acceptance are recorded in
[the pilot validation record](../development/testing/navigation-pilot-validation.md).

### Integration delivery, December 3, 2026

[PR #105](https://github.com/Sammieblz/tholi/pull/105) brings the seven staged
changes together against main. Actual knowledge-profile startup exposed and
verified corrections to the fetcher bootstrap and extraction tmpfs mounts.
The validation record separates the complete earlier combined checks from the
final correction's gate and the installed Windows legacy-browser checks.

The pilot reuses the deployment's configured OIDC issuer and explicit workspace
membership. Organization policy cannot add an identity provider or infer
membership from an email domain. An operator can configure federation at the
existing identity provider; production organization identity rollout remains
part of deployment approval.

The packaged Local baseline is retained. Optional language/vision promotion,
baseline-to-candidate quality comparison, live-provider and customer outcomes,
native store permission prompts and manual screen-reader acceptance remain
evidence gates. Implemented pilot controls do not establish production or beta
qualification, and do not authorize deployment, packaging or store publication.
