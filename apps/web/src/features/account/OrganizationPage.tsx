import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import {
  workspacePageSchema,
  policyCatalogSchema,
} from "../../../../../packages/navigation-core/contracts-authorization";
import { serviceCapabilitiesSchema } from "../../../../../packages/navigation-core/contracts-service";
import {
  organizationWorkflowSchema,
  organizationWorkflowDraftSchema,
  organizationWorkflowPageSchema,
  organizationPublicationHistorySchema,
  pilotObservationSchema,
  organizationPolicyRecordSchema,
  organizationPolicySchema,
  knowledgeSourcePageSchema,
  knowledgeSourceSchema,
  knowledgeSourceExportSchema,
  documentaryRetrievalSchema,
  documentationCrawlJobSchema,
  ORGANIZATION_LIMITS,
  type OrganizationWorkflow,
} from "../../../../../packages/navigation-core/contracts-organization";
import { workflowGuideSchema } from "../../../../../packages/navigation-core/workflow-contracts";
import { jobSchema } from "../../../../../packages/navigation-core/contracts-jobs";
import { workflowGuides } from "../../../../../packages/navigation-core/guides";
import {
  capturedWorkflowGuide,
  workflowCaptureSchema,
} from "../../../../../packages/navigation-core/workflow-capture";
import { downloadJson } from "../../../../../packages/browser-adapter/download";
import { useAccount } from "./session";
import { useAccountOperation } from "./useAccountOperation";
import { accountError } from "./account-error";
import { AccountConfirmation } from "./AccountConfirmation";
import "./organization.css";

export function OrganizationPage() {
  const account = useAccount(),
    request = account.request;
  const [workspaces, setWorkspaces] = useState<
    z.infer<typeof workspacePageSchema>["items"]
  >([]);
  const [selected, setSelected] = useState("");
  const [state, setState] = useState("loading"),
    [error, setError] = useState("");
  const [imports, setImports] = useState(false);
  const [publicCrawling, setPublicCrawling] = useState(false);
  const id = useId();
  useEffect(() => {
    const abort = new AbortController();
    setState("loading");
    setWorkspaces([]);
    setSelected("");
    setError("");
    void (async () => {
      const capabilities = await request(
        "/api/v1/capabilities",
        serviceCapabilitiesSchema,
        "GET",
        undefined,
        abort.signal,
      );
      if (!capabilities.capabilities.includes("organization-pilot")) {
        if (!abort.signal.aborted) setState("unavailable");
        return;
      }
      const result = await request(
        "/api/v1/workspaces",
        workspacePageSchema,
        "GET",
        undefined,
        abort.signal,
      );
      if (abort.signal.aborted) return;
      const organizations = result.items.filter(
        (w) => w.kind === "organization",
      );
      setWorkspaces(organizations);
      setSelected(organizations[0]?.id || "");
      setImports(
        capabilities.capabilities.includes("organization-document-import"),
      );
      setPublicCrawling(
        capabilities.capabilities.includes(
          "organization-public-document-crawl",
        ),
      );
      setState("ready");
    })().catch((failure) => {
      if (!abort.signal.aborted) {
        setError(accountError(failure));
        setState("error");
      }
    });
    return () => abort.abort();
  }, [request]);
  return (
    <section
      className="organization"
      aria-labelledby={id}
      aria-busy={state === "loading"}
    >
      <header>
        <p className="eyebrow">A SHARED WAY FORWARD</p>
        <h1 id={id}>Team workspace</h1>
        <p>
          Prepare clear, reviewed guidance for your team. Personal Local
          guidance and personal saved data stay separate.
        </p>
      </header>
      {state === "loading" && (
        <p role="status">Opening your team workspaces.</p>
      )}
      {error && (
        <p role="alert" className="auth-error">
          {error}
        </p>
      )}
      {state === "unavailable" && (
        <p>
          Team pilot services are not enabled on this deployment. Your personal
          account and Local guidance remain available.
        </p>
      )}
      {state === "ready" && !workspaces.length && (
        <p>
          You do not have an organization membership yet. Ask your pilot
          administrator to add your Tholi account.
        </p>
      )}
      {!!workspaces.length && (
        <label className="organization-selector">
          Organization workspace
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            {workspaces.map((w, i) => (
              <option key={w.id} value={w.id}>
                Workspace {i + 1} ({w.id.slice(0, 8)})
              </option>
            ))}
          </select>
        </label>
      )}
      {selected && (
        <TeamWorkspace
          key={selected}
          workspaceId={selected}
          imports={imports}
          publicCrawling={publicCrawling}
        />
      )}
    </section>
  );
}

function TeamWorkspace({
  workspaceId,
  imports,
  publicCrawling,
}: {
  workspaceId: string;
  imports: boolean;
  publicCrawling: boolean;
}) {
  const account = useAccount(),
    request = account.request,
    operation = useAccountOperation(account);
  const base = `/api/v1/workspaces/${workspaceId}/organization` as const;
  const [workflows, setWorkflows] = useState<OrganizationWorkflow[]>([]);
  const [sources, setSources] = useState<
    z.infer<typeof knowledgeSourceSchema>[]
  >([]);
  const [policy, setPolicy] =
    useState<z.infer<typeof organizationPolicyRecordSchema>>();
  const [actions, setActions] = useState<string[]>([]),
    [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0),
    [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<OrganizationWorkflow>();
  const [history, setHistory] = useState<{
    id: string;
    revisions: z.infer<
      typeof organizationPublicationHistorySchema
    >["revisions"];
  }>();
  const [origins, setOrigins] = useState("");
  const [policyDraft, setPolicyDraft] =
    useState<z.infer<typeof organizationPolicySchema>>();
  const [query, setQuery] = useState(""),
    [origin, setOrigin] = useState("");
  const [retrieval, setRetrieval] =
    useState<z.infer<typeof documentaryRetrievalSchema>>();
  const [crawlUrl, setCrawlUrl] = useState("");
  const [crawlResult, setCrawlResult] =
    useState<z.infer<typeof documentationCrawlJobSchema>>();
  const crawlAttempt = useRef<{ id: string; url: string } | undefined>(
    undefined,
  );
  const heading = useId(),
    policyId = useId();
  useEffect(() => {
    const abort = new AbortController();
    setLoading(true);
    setError("");
    void Promise.all([
      request(
        `${base}/workflows`,
        organizationWorkflowPageSchema,
        "GET",
        undefined,
        abort.signal,
      ),
      request(
        `${base}/sources`,
        knowledgeSourcePageSchema,
        "GET",
        undefined,
        abort.signal,
      ),
      request(
        `${base}/policy`,
        organizationPolicyRecordSchema,
        "GET",
        undefined,
        abort.signal,
      ),
      request(
        `/api/v1/workspaces/${workspaceId}/policies`,
        policyCatalogSchema,
        "GET",
        undefined,
        abort.signal,
      ),
    ])
      .then(([guides, documents, currentPolicy, permissions]) => {
        if (abort.signal.aborted) return;
        setWorkflows(guides.items);
        setSources(documents.items);
        setPolicy(currentPolicy);
        setPolicyDraft(currentPolicy.policy);
        setOrigins(currentPolicy.policy.allowedOrigins.join("\n"));
        setOrigin(currentPolicy.policy.allowedOrigins[0] || "");
        setActions(permissions.allowedActions);
        setLoading(false);
      })
      .catch((failure) => {
        if (!abort.signal.aborted) {
          setWorkflows([]);
          setSources([]);
          setActions([]);
          setPolicy(undefined);
          setPolicyDraft(undefined);
          setOrigins("");
          setRetrieval(undefined);
          setHistory(undefined);
          setEditing(undefined);
          setCrawlResult(undefined);
          setError(accountError(failure));
          setLoading(false);
        }
      });
    return () => abort.abort();
  }, [request, base, workspaceId, refresh]);
  const changed = () => {
    setHistory(undefined);
    setRefresh((n) => n + 1);
    setRetrieval(undefined);
    setEditing(undefined);
  };
  const runningCrawl =
    crawlResult && ["queued", "running"].includes(crawlResult.status)
      ? crawlResult.id
      : undefined;
  useEffect(() => {
    if (!runningCrawl) return;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        if (document.visibilityState === "hidden") {
          timer = setTimeout(poll, 2000);
          return;
        }
        const result = await request(
          `${base}/crawl-jobs/${runningCrawl}`,
          documentationCrawlJobSchema,
          "GET",
          undefined,
          abort.signal,
        );
        if (abort.signal.aborted) return;
        setCrawlResult(result);
        if (!["queued", "running"].includes(result.status)) {
          crawlAttempt.current = undefined;
          setRefresh((value) => value + 1);
        } else timer = setTimeout(poll, 1500);
      } catch (failure) {
        if (!abort.signal.aborted) setError(accountError(failure));
      }
    };
    timer = setTimeout(poll, 1000);
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [request, base, runningCrawl, refresh]);
  const transition = (
    workflow: OrganizationWorkflow,
    action: "submit" | "approve" | "publish" | "retire" | "restore",
    publishedRevision?: string,
  ) =>
    operation.run(
      (signal) =>
        request(
          `${base}/workflows/${workflow.id}/actions`,
          organizationWorkflowSchema,
          "POST",
          {
            expectedRevision: workflow.revision,
            contentHash: workflow.contentHash,
            action,
            ...(publishedRevision ? { publishedRevision } : {}),
          },
          signal,
        ),
      changed,
      "Workflow updated. Publication and task completion are separate events.",
    );
  return (
    <div aria-busy={loading || operation.busy}>
      <p role="status">
        {loading
          ? "Loading current policies and shared content."
          : operation.notice}
      </p>
      {(error || operation.error) && (
        <p role="alert" className="auth-error">
          {error || operation.error} Refresh before repeating a change.
        </p>
      )}
      <div className="account-actions">
        <button disabled={operation.busy || loading} onClick={changed}>
          Refresh workspace
        </button>
      </div>
      <section className="organization-panel" aria-labelledby={policyId}>
        <h2 id={policyId}>Application access</h2>
        <p>
          Only approved application origins can receive published guidance or
          documentary hints. This does not grant website access in a browser.
        </p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!policy) return;
            const parsed = organizationPolicySchema.safeParse({
              ...policyDraft,
              allowedOrigins: origins.split(/\s+/).filter(Boolean),
            });
            if (!parsed.success) {
              setError(
                "Enter distinct application origins, such as https://github.com. Leave out paths and query strings.",
              );
              return;
            }
            setError("");
            void operation.run(
              (signal) =>
                request(
                  `${base}/policy`,
                  organizationPolicyRecordSchema,
                  "PATCH",
                  { expectedRevision: policy.revision, policy: parsed.data },
                  signal,
                ),
              changed,
              "Application policy updated.",
            );
          }}
        >
          <label>
            Approved application origins
            <textarea
              value={origins}
              onChange={(e) => setOrigins(e.target.value)}
              disabled={
                !actions.includes("organization.policy") || operation.busy
              }
              aria-describedby={`${policyId}-help`}
            />
          </label>
          <p id={`${policyId}-help`}>
            One origin per line. Only the workspace owner can change this
            policy. Cloud inference, image sharing and automatic learning remain
            separate choices.
          </p>
          {policyDraft && (
            <fieldset
              disabled={
                !actions.includes("organization.policy") || operation.busy
              }
            >
              <legend>Organization data permissions</legend>
              <p>
                These limits apply to team features. Each person still chooses
                whether to share.
              </p>
              <label>
                <input
                  type="checkbox"
                  checked={policyDraft.cloudInference}
                  onChange={({ target }) =>
                    setPolicyDraft({
                      ...policyDraft,
                      cloudInference: target.checked,
                      ...(!target.checked && {
                        providers: [],
                        imageTransmission: false,
                      }),
                    })
                  }
                />
                Allow cloud inference
              </label>
              {policyDraft.cloudInference && (
                <fieldset>
                  <legend>Permitted providers</legend>
                  {(
                    ["gemini", "openai", "anthropic", "openrouter"] as const
                  ).map((provider) => (
                    <label key={provider}>
                      <input
                        type="checkbox"
                        checked={policyDraft.providers.includes(provider)}
                        onChange={({ target }) =>
                          setPolicyDraft({
                            ...policyDraft,
                            providers: target.checked
                              ? [...policyDraft.providers, provider]
                              : policyDraft.providers.filter(
                                  (item) => item !== provider,
                                ),
                          })
                        }
                      />
                      {
                        {
                          gemini: "Gemini",
                          openai: "OpenAI",
                          anthropic: "Anthropic",
                          openrouter: "OpenRouter",
                        }[provider]
                      }
                    </label>
                  ))}
                  <label>
                    <input
                      type="checkbox"
                      checked={policyDraft.imageTransmission}
                      onChange={({ target }) =>
                        setPolicyDraft({
                          ...policyDraft,
                          imageTransmission: target.checked,
                        })
                      }
                    />
                    Allow masked images with inference
                  </label>
                </fieldset>
              )}
              <label>
                <input
                  type="checkbox"
                  checked={policyDraft.persistentLearning}
                  onChange={({ target }) =>
                    setPolicyDraft({
                      ...policyDraft,
                      persistentLearning: target.checked,
                    })
                  }
                />
                Allow opt-in navigation learning
              </label>
            </fieldset>
          )}
          {actions.includes("organization.policy") && (
            <button disabled={!policy || operation.busy} type="submit">
              Save application policy
            </button>
          )}
        </form>
      </section>
      <section className="organization-panel" aria-labelledby={heading}>
        <h2 id={heading}>Reviewed workflows</h2>
        <p>
          A draft is shared for review. Another owner or administrator must
          approve its exact content before publication. Published instructions
          still need fresh browser checks.
        </p>
        {actions.includes("organization.write") && (
          <WorkflowEditor
            key={editing ? `${editing.id}:${editing.revision}` : "new"}
            editing={editing}
            busy={operation.busy}
            onSave={(guide, applicationOrigin) =>
              operation.run(
                (signal) =>
                  request(
                    `${base}/workflows/${editing?.id || crypto.randomUUID()}`,
                    organizationWorkflowSchema,
                    "POST",
                    {
                      expectedRevision: editing?.revision || "0",
                      origin: applicationOrigin,
                      guide,
                    },
                    signal,
                  ),
                changed,
                "Draft saved. It has not been published.",
              )
            }
          />
        )}
        {!loading && !workflows.length && (
          <p>
            No shared workflows yet. Start with a pilot template or import a
            capture.
          </p>
        )}
        <ul className="organization-items">
          {workflows.map((workflow) => (
            <li key={workflow.id}>
              <h3>{workflow.guide.purpose}</h3>
              <p className="organization-meta">
                {workflow.status} · Revision {workflow.revision} ·{" "}
                {workflow.origin}
              </p>
              <details>
                <summary>Review instructions</summary>
                <ol>
                  {workflow.guide.milestones.map((step) => (
                    <li key={step.id}>
                      {step.instruction}{" "}
                      <small>Target: {step.targets.join(", ")}</small>
                    </li>
                  ))}
                </ol>
              </details>
              <div className="account-actions">
                <button
                  disabled={operation.busy}
                  onClick={() =>
                    operation.run(
                      (signal) =>
                        request(
                          `${base}/workflows/${workflow.id}/publications`,
                          organizationPublicationHistorySchema,
                          "GET",
                          undefined,
                          signal,
                        ),
                      (result) =>
                        setHistory({
                          id: workflow.id,
                          revisions: result.revisions,
                        }),
                      "Publication history loaded.",
                    )
                  }
                >
                  Publication history and outcomes
                </button>
                {(workflow.authorId === account.session?.account.id ||
                  actions.includes("organization.publish")) && (
                  <button
                    disabled={operation.busy}
                    onClick={() => setEditing(workflow)}
                  >
                    Edit a new draft
                  </button>
                )}
                {workflow.status === "draft" &&
                  workflow.authorId === account.session?.account.id && (
                    <button
                      disabled={operation.busy}
                      onClick={() => transition(workflow, "submit")}
                    >
                      Request review
                    </button>
                  )}
                {workflow.status === "review" &&
                  workflow.authorId !== account.session?.account.id &&
                  actions.includes("organization.publish") && (
                    <button
                      disabled={operation.busy}
                      onClick={() => transition(workflow, "approve")}
                    >
                      Approve reviewed content
                    </button>
                  )}
                {workflow.status === "approved" &&
                  actions.includes("organization.publish") && (
                    <button
                      disabled={operation.busy}
                      onClick={() => transition(workflow, "publish")}
                    >
                      Publish workflow
                    </button>
                  )}
                {actions.includes("organization.publish") &&
                  workflow.status !== "retired" && (
                    <AccountConfirmation
                      label="Retire workflow"
                      title="Retire this workflow?"
                      description="The published copy will no longer be offered. Existing history remains subject to retention."
                      busy={operation.busy}
                      onConfirm={() => transition(workflow, "retire")}
                    />
                  )}
              </div>
              {history?.id === workflow.id &&
                (history.revisions.length ? (
                  <ol>
                    {history.revisions.map((entry) => (
                      <li key={entry.revision}>
                        Revision {entry.revision} ·{" "}
                        <time dateTime={entry.publishedAt}>
                          {new Date(entry.publishedAt).toLocaleString()}
                        </time>{" "}
                        <PilotEvidence
                          key={entry.revision}
                          counts={entry.evidence}
                          revision={entry.revision}
                          busy={operation.busy}
                          record={
                            actions.includes("organization.publish")
                              ? (observation, saved) =>
                                  operation.run(
                                    (signal) =>
                                      request(
                                        `${base}/workflows/${workflow.id}/observations`,
                                        organizationPublicationHistorySchema,
                                        "POST",
                                        observation,
                                        signal,
                                      ),
                                    (result) => {
                                      setHistory({
                                        id: workflow.id,
                                        revisions: result.revisions,
                                      });
                                      saved();
                                    },
                                    "Pilot observation recorded.",
                                  )
                              : undefined
                          }
                        />
                        {actions.includes("organization.publish") && (
                          <button
                            disabled={operation.busy}
                            onClick={() =>
                              transition(workflow, "restore", entry.revision)
                            }
                          >
                            Restore revision {entry.revision} as draft
                          </button>
                        )}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p>No publications yet.</p>
                ))}
            </li>
          ))}
        </ul>
      </section>
      <section className="organization-panel">
        <h2>Knowledge sources</h2>
        <p>
          Import company material deliberately. Documents help explain an
          application; they do not prove that a step succeeded.
        </p>
        {actions.includes("organization.publish") && (
          <DocumentImport
            imports={imports}
            origins={policy?.policy.allowedOrigins || []}
            busy={operation.busy}
            onImport={(body, file) =>
              operation.run(
                (signal) =>
                  request(
                    `${base}/${file ? "imports" : "sources"}`,
                    knowledgeSourceSchema,
                    "POST",
                    body,
                    signal,
                  ),
                changed,
                "Source imported for this workspace.",
              )
            }
          />
        )}
        {publicCrawling && actions.includes("organization.publish") && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              let page: URL;
              try {
                page = new URL(crawlUrl.trim());
              } catch {
                setError("Enter a public HTTPS documentation page.");
                return;
              }
              if (
                page.protocol !== "https:" ||
                page.username ||
                page.password ||
                page.search ||
                page.hash ||
                !policy?.policy.allowedOrigins.includes(page.origin)
              ) {
                setError(
                  "Choose a query-free public HTTPS page from an approved application origin.",
                );
                return;
              }
              setError("");
              if (crawlAttempt.current?.url !== page.href)
                crawlAttempt.current = {
                  id: crypto.randomUUID(),
                  url: page.href,
                };
              void operation.run(
                (signal) =>
                  request(
                    `${base}/crawl-jobs`,
                    documentationCrawlJobSchema,
                    "POST",
                    {
                      id: crawlAttempt.current!.id,
                      input: {
                        schemaVersion: 1,
                        origin: page.origin,
                        url: page.href,
                      },
                    },
                    signal,
                  ),
                (result) => {
                  setCrawlResult(result);
                  if (!["queued", "running"].includes(result.status))
                    crawlAttempt.current = undefined;
                  changed();
                },
                "The documentation import was queued. You can leave this page while it continues.",
              );
            }}
          >
            <h3>Import a public documentation section</h3>
            <p>
              Tholi checks the site’s robots rules and imports up to eight
              public pages from this section. It does not sign in, use your
              browser session or crawl application records.
            </p>
            <label>
              Public HTTPS documentation page
              <input
                type="url"
                value={crawlUrl}
                onChange={(event) => setCrawlUrl(event.target.value)}
                placeholder="https://docs.example.com/guides/"
                maxLength={2048}
                required
              />
            </label>
            <button
              disabled={!crawlUrl.trim() || operation.busy || !!runningCrawl}
            >
              Check and import public pages
            </button>
          </form>
        )}
        {crawlResult && (
          <p role="status">
            Import {crawlResult.status}. Saved {crawlResult.sourceIds.length}{" "}
            pages. Checked {crawlResult.visited}
            {crawlResult.skipped
              ? `, skipped ${crawlResult.skipped} by access rules or page limits.`
              : "."}
          </p>
        )}
        {runningCrawl && (
          <button
            disabled={operation.busy}
            onClick={() =>
              operation.run(
                async (signal) => {
                  const path =
                    `/api/v1/workspaces/${workspaceId}/jobs/${runningCrawl}` as const;
                  const job = await request(
                    path,
                    jobSchema,
                    "GET",
                    undefined,
                    signal,
                  );
                  await request(
                    `${path}/cancel`,
                    jobSchema,
                    "POST",
                    { expectedRevision: job.revision },
                    signal,
                  );
                  return request(
                    `${base}/crawl-jobs/${runningCrawl}`,
                    documentationCrawlJobSchema,
                    "GET",
                    undefined,
                    signal,
                  );
                },
                setCrawlResult,
                "Import cancellation requested. Pages already saved remain in your workspace.",
              )
            }
          >
            Stop importing
          </button>
        )}
        <ul className="organization-items">
          {sources.map((source) => (
            <li key={source.id}>
              <h3>{source.title}</h3>
              <p>
                {source.chunks} sections · {source.origin}
              </p>
              {source.sourceUrl && (
                <p>
                  <a href={source.sourceUrl} target="_blank" rel="noreferrer">
                    Open cited public page
                  </a>
                </p>
              )}
              <button
                disabled={operation.busy}
                onClick={() => {
                  void operation.run(
                    (signal) =>
                      request(
                        `${base}/sources/${source.id}`,
                        knowledgeSourceExportSchema,
                        "GET",
                        undefined,
                        signal,
                      ),
                    (value) =>
                      downloadJson(value, "tholi-knowledge-source.json"),
                    "Extracted source exported. The original uploaded file is not retained.",
                  );
                }}
              >
                Export extracted source
              </button>
              {actions.includes("organization.publish") && (
                <AccountConfirmation
                  label="Forget source"
                  title="Forget this source?"
                  description="Its extracted content will be removed from current retrieval. Already transmitted copies cannot be recalled."
                  busy={operation.busy}
                  onConfirm={() => {
                    void operation.run(
                      (signal) =>
                        request(
                          `${base}/sources/${source.id}`,
                          z.object({ deleted: z.literal(true) }),
                          "DELETE",
                          { expectedRevision: source.revision },
                          signal,
                        ),
                      changed,
                      "Source removed from retrieval.",
                    );
                  }}
                />
              )}
            </li>
          ))}
        </ul>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void operation.run(
              (signal) =>
                request(
                  `${base}/retrieve`,
                  documentaryRetrievalSchema,
                  "POST",
                  { origin, query },
                  signal,
                ),
              setRetrieval,
              "Current authorized source results loaded.",
            );
          }}
        >
          <h3>Inspect documentary hints</h3>
          <label>
            Application
            <select value={origin} onChange={(e) => setOrigin(e.target.value)}>
              {policy?.policy.allowedOrigins.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Find information
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              maxLength={1000}
            />
          </label>
          <button disabled={!origin || !query.trim() || operation.busy}>
            Find source sections
          </button>
        </form>
        {retrieval && (
          <div role="region" aria-label="Documentary results">
            <p>
              {retrieval.bundles.length
                ? "Documentation, not verified navigation evidence."
                : "No relevant authorized sections were found."}
            </p>
            {retrieval.bundles.map((bundle) => (
              <blockquote key={`${bundle.sourceId}:${bundle.locator}`}>
                <p>{bundle.text}</p>
                <cite>
                  {bundle.title}, {bundle.locator}
                  {bundle.sourceUrl && (
                    <>
                      {" "}
                      <a
                        href={bundle.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open source
                      </a>
                    </>
                  )}
                </cite>
              </blockquote>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function PilotEvidence({
  counts,
  revision,
  busy,
  record,
}: {
  counts: z.infer<
    typeof organizationPublicationHistorySchema
  >["revisions"][number]["evidence"];
  revision: string;
  busy: boolean;
  record?: (
    value: z.infer<typeof pilotObservationSchema>,
    saved: () => void,
  ) => Promise<void>;
}) {
  const attempt = useRef("");
  return (
    <div className="pilot-evidence">
      <p>
        {counts.attempts === 0
          ? "No supervised attempts recorded."
          : counts.verified + counts.abandoned === 0
            ? "Collecting outcome evidence."
            : "Observed outcomes available for review."}
      </p>
      {counts.attempts > 0 && (
        <dl>
          {Object.entries({
            Attempts: counts.attempts,
            Viewed: counts.viewed,
            Followed: counts.followed,
            "Independently verified": counts.verified,
            Abandoned: counts.abandoned,
            Unverified: counts.attempts - counts.verified - counts.abandoned,
            "Stale target rejected": counts.stale,
          }).map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {record && (
        <details>
          <summary>Record a supervised attempt</summary>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget,
                values = new FormData(form);
              attempt.current ||= crypto.randomUUID();
              const observation = pilotObservationSchema.parse({
                attemptId: attempt.current,
                revision,
                engagement: values.get("engagement"),
                outcome: values.get("outcome"),
                staleTargetRejected: values.has("stale"),
              });
              void record(observation, () => {
                attempt.current = "";
                form.reset();
              });
            }}
          >
            <p>
              Record one attempt with the participant’s permission. Count a
              completion only after you check the resulting record or
              destination state outside the guide.
            </p>
            <fieldset disabled={busy}>
              <legend>Observer’s record</legend>
              <label>
                Guide use
                <select name="engagement">
                  <option value="unseen">Guide never opened</option>
                  <option value="viewed">Viewed only</option>
                  <option value="followed">Followed guidance</option>
                </select>
              </label>
              <label>
                Observed outcome
                <select name="outcome">
                  <option value="unverified">
                    No independent result observed
                  </option>
                  <option value="abandoned">
                    Participant abandoned the task
                  </option>
                  <option value="destination-record">
                    Verified the resulting application record
                  </option>
                  <option value="destination-state">
                    Verified the resulting destination state
                  </option>
                </select>
              </label>
              <label>
                <input name="stale" type="checkbox" />A stale target was
                rejected
              </label>
              <button type="submit">Save observation</button>
            </fieldset>
          </form>
        </details>
      )}
    </div>
  );
}

function WorkflowEditor({
  editing,
  busy,
  onSave,
}: {
  editing?: OrganizationWorkflow;
  busy: boolean;
  onSave: (guide: OrganizationWorkflow["guide"], origin: string) => void;
}) {
  const templates = workflowGuides.filter((g) =>
    ["github.repository.create", "jira.work-item.create"].includes(g.id),
  );
  const [guide, setGuide] = useState(() =>
    structuredClone(editing?.guide || templates[0]),
  );
  const [origin, setOrigin] = useState(editing?.origin || "https://github.com");
  const [captureError, setCaptureError] = useState("");
  const [importing, setImporting] = useState(false);
  const captureRead = useRef(0);
  const captureId = useId();
  useEffect(
    () => () => {
      captureRead.current++;
    },
    [],
  );
  return (
    <details open={!!editing} className="organization-editor">
      <summary>
        {editing ? "Edit workflow draft" : "Create a workflow draft"}
      </summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const values = new FormData(e.currentTarget);
          const terms = (key: string) =>
            String(values.get(key) || "")
              .split("\n")
              .map((value) => value.trim())
              .filter(Boolean);
          const candidate = {
            ...guide,
            milestones: guide.milestones.map((step, index) => ({
              ...step,
              targets: terms(`targets-${index}`),
              context: terms(`context-${index}`),
              roles: values.getAll(`roles-${index}`).length
                ? values.getAll(`roles-${index}`).map(String)
                : undefined,
            })),
          };
          const valid = organizationWorkflowDraftSchema.safeParse({
            expectedRevision: editing?.revision || "0",
            origin,
            guide: candidate,
          });
          if (!valid.success) {
            setCaptureError(
              "Check the origin and step labels. Each step needs 1 to 12 target labels and at most 8 region labels. Remove private values before saving.",
            );
            return;
          }
          setCaptureError("");
          onSave(valid.data.guide, valid.data.origin);
        }}
      >
        {!editing && (
          <label>
            Pilot template
            <select
              value={guide.id}
              onChange={(e) => {
                const template = templates.find((g) => g.id === e.target.value);
                if (!template) return;
                setGuide(structuredClone(template));
                setOrigin(
                  template.platform === "github" ? "https://github.com" : "",
                );
              }}
            >
              {!templates.some((t) => t.id === guide.id) && (
                <option value={guide.id}>
                  Captured draft: {guide.purpose}
                </option>
              )}
              {templates.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.purpose}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Or import an extension capture
          <input
            type="file"
            accept=".json,application/json"
            disabled={busy || importing}
            aria-describedby={captureId}
            onChange={(event) => {
              const file = event.target.files?.[0],
                version = ++captureRead.current;
              if (!file) return;
              if (file.size > 65536) {
                setCaptureError(
                  "Choose a Tholi draft capture no larger than 64 KiB.",
                );
                return;
              }
              setImporting(true);
              setCaptureError("");
              void file
                .text()
                .then(async (text) => {
                  const capture = workflowCaptureSchema.parse(JSON.parse(text)),
                    captured = await capturedWorkflowGuide(capture);
                  if (captureRead.current === version) {
                    setGuide(captured);
                    setOrigin(capture.origin);
                  }
                })
                .catch(() => {
                  if (captureRead.current === version)
                    setCaptureError(
                      "The capture could not be read. Export a reviewed Tholi draft without private values.",
                    );
                })
                .finally(() => {
                  if (captureRead.current === version) setImporting(false);
                });
            }}
          />
        </label>
        <p id={captureId} role={captureError ? "alert" : undefined}>
          {captureError ||
            "Capture the current instruction from the extension's Live observation tools, then review the exported draft here. Captures are authored hints, not verified navigation history."}
        </p>
        <label>
          Workflow name
          <input
            required
            maxLength={160}
            value={guide.purpose}
            onChange={(e) => setGuide({ ...guide, purpose: e.target.value })}
          />
        </label>
        <label>
          Application origin
          <input
            required
            type="url"
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
            placeholder="https://your-team.atlassian.net"
          />
        </label>
        <ol>
          {guide.milestones.map((step, index) => (
            <li
              key={JSON.stringify([
                guide.id,
                step.id,
                step.targets,
                step.context,
              ])}
            >
              <label>
                Step {index + 1}
                <textarea
                  required
                  maxLength={500}
                  value={step.instruction}
                  onChange={(e) =>
                    setGuide({
                      ...guide,
                      milestones: guide.milestones.map((value, n) =>
                        n === index
                          ? { ...value, instruction: e.target.value }
                          : value,
                      ),
                    })
                  }
                />
              </label>
              <details>
                <summary>Targeting for step {index + 1}</summary>
                <p>
                  Enter one visible label per line. Add a region to distinguish
                  controls with the same name. Ambiguous matches require another
                  observation.
                </p>
                <label>
                  Control labels
                  <textarea
                    name={`targets-${index}`}
                    required
                    maxLength={1931}
                    defaultValue={step.targets.join("\n")}
                  />
                </label>
                <label>
                  Region or form labels
                  <textarea
                    name={`context-${index}`}
                    maxLength={807}
                    defaultValue={(step.context || []).join("\n")}
                  />
                </label>
                <fieldset>
                  <legend>Allowed interface roles</legend>
                  <p>
                    Leave all roles unselected to match by label and region.
                  </p>
                  {workflowGuideSchema.shape.milestones.element.shape.roles
                    .unwrap()
                    .element.options.map((role) => (
                      <label key={role}>
                        <input
                          type="checkbox"
                          name={`roles-${index}`}
                          value={role}
                          defaultChecked={step.roles?.includes(role) || false}
                        />
                        {role}
                      </label>
                    ))}
                </fieldset>
              </details>
            </li>
          ))}
        </ol>
        <p>
          Review the draft for private values before sharing it with your
          workspace.
        </p>
        <button disabled={busy || importing}>Save reviewed draft</button>
      </form>
    </details>
  );
}

function DocumentImport({
  imports,
  origins,
  busy,
  onImport,
}: {
  imports: boolean;
  origins: string[];
  busy: boolean;
  onImport: (body: unknown, file: boolean) => void;
}) {
  const [title, setTitle] = useState(""),
    [origin, setOrigin] = useState(origins[0] || "");
  const [text, setText] = useState(""),
    [file, setFile] = useState<File>(),
    [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const readerRef = useRef<FileReader | undefined>(undefined);
  useEffect(() => () => readerRef.current?.abort(), []);
  const id = useId();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const application = origins.includes(origin) ? origin : origins[0];
    if (!application) {
      setError("Approve an application origin first.");
      return;
    }
    if (!file) {
      onImport(
        { schemaVersion: 1, title, origin: application, format: "text", text },
        false,
      );
      return;
    }
    const format = (
      {
        txt: "text",
        md: "markdown",
        html: "html",
        htm: "html",
        pdf: "pdf",
        docx: "docx",
      } as const
    )[file.name.split(".").at(-1)?.toLowerCase() as "txt"];
    if (!format || file.size > ORGANIZATION_LIMITS.documentBytes) {
      setError("Choose a supported file no larger than 2 MiB.");
      return;
    }
    const reader = new FileReader();
    readerRef.current = reader;
    setReading(true);
    reader.onerror = () => {
      setReading(false);
      setError("This file could not be read.");
    };
    reader.onload = () => {
      setReading(false);
      onImport(
        {
          schemaVersion: 1,
          title,
          origin: application,
          format,
          base64: String(reader.result).split(",")[1],
        },
        true,
      );
    };
    reader.readAsDataURL(file);
  };
  return (
    <details className="organization-editor">
      <summary>Import a source</summary>
      <form
        onSubmit={(e) => {
          void submit(e);
        }}
      >
        <fieldset disabled={busy || reading}>
          <legend>Review a shared source</legend>
          <label>
            Source title
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
            />
          </label>
          <label>
            Application
            <select
              required
              value={origins.includes(origin) ? origin : origins[0] || ""}
              onChange={(e) => setOrigin(e.target.value)}
            >
              <option value="">Choose an approved application</option>
              {origins.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Text or Markdown
            <textarea
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setFile(undefined);
              }}
              maxLength={ORGANIZATION_LIMITS.extractedBytes}
            />
          </label>
          {imports ? (
            <label>
              Or choose a document
              <input
                type="file"
                accept=".txt,.md,.html,.htm,.pdf,.docx"
                onChange={(e) => {
                  setFile(e.target.files?.[0]);
                  setText("");
                }}
                aria-describedby={id}
              />
            </label>
          ) : (
            <p>
              File conversion is not configured. You can import reviewed text or
              Markdown.
            </p>
          )}
          <p id={id}>
            Files: 2 MiB maximum. Text-bearing PDF: up to 100 pages. Encrypted
            and image-only PDFs are not supported. Imports are shared with
            current workspace members.
          </p>
          {error && (
            <p role="alert" className="auth-error">
              {error}
            </p>
          )}
          <button disabled={!text.trim() && !file}>
            Import reviewed source
          </button>
        </fieldset>
        {reading && <p role="status">Preparing the selected document.</p>}
      </form>
    </details>
  );
}
