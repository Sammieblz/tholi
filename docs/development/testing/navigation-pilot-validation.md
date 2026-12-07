# Navigation pilot implementation validation

This record covers the November 30 and December 3, 2026 implementation work. Website version
0.1.1 and extension/API version 0.11.0 are retained.

## Implementation ownership

| Capability                                       | Existing owner extended                                            |
| ------------------------------------------------ | ------------------------------------------------------------------ |
| Current perception and risky legacy interactions | Page discovery and PageCoach                                       |
| Optional ranking profiles                        | NLP model profiles and derived indexes                             |
| Organization policy and reviewed workflows       | Scoped organization service and PostgreSQL repositories            |
| Durable documentation imports                    | PostgreSQL jobs, scoped source storage and isolated fetcher        |
| JavaScript documentation                         | Internal Playwright renderer and bounded public resource transport |
| Team administration                              | Website account workspace                                          |
| Current published instructions                   | Privileged sidebar and background session owner                    |
| Legacy browser scenarios                         | Shared Selenium adapters and Playwright fixtures                   |
| Model-free service proposals                     | Existing normalization, BM25 and navigation proposal validation    |

## Observed focused checks

- Chromium and Firefox team-workspace fixtures passed with synthetic account
  responses, both themes, widths 375, 768, 1024 and 1440, keyboard navigation,
  unverified outcomes and revoked membership.
- The focused six-suite API cohort passed 168 checks, including document
  conversion, public fetching, job recovery and account authorization.
- The isolated renderer fixture passed. It executed a local documentation
  script and rejected cross-origin, metadata-service and application POST
  requests.
- The first full local PR attempt failed. Its crawler expectation reflected the
  earlier traversal behavior, and two checks exceeded their test deadlines.
  The focused rerun passed. Fresh full-cohort evidence is required for the final
  implementation.

## Completed November 30 checks

The complete `test:ci` run `2c58964a-209b-4599-815d-46d13a794349` passed
typecheck, the production build, immutable build preparation, 1,402 unit checks,
and the core, integration, Firefox and website UI groups. Its timing record is
`output/qa/timing-ci-all.json`; later runs can replace that working report.

The separate local stack `tholi-smoke-mx3y4th9-01f77ac0` passed against the
working tree at `b9da21e2`. This included real PostgreSQL migrations and crawl
lease recovery, website registration and verification, account and private-data
workflows in both browsers, nine VM portability checks and ten replica
resilience checks. Live Gemini stayed disabled. Owned containers and volumes
were removed. The report records its dirty working tree explicitly.

[GitHub run 46543677714](https://github.com/Sammieblz/tholi/actions/runs/46543677714)
passed every job for committed revision `b9da21e2`, including the container
cohort and native Chrome/Firefox checks on macOS 15 and 26, each on arm64 and
Intel. These results supersede the earlier failing attempts for that combined
implementation; they do not relabel historical PR reports.

## December 3 knowledge-profile correction

The actual optional profile revealed that the public documentation fetcher
exited without listening. Esbuild had shared its adapter with the API and moved
the adapter's main-module guard into a chunk. A dedicated executable bootstrap
now owns startup. The generated `public-documentation-fetcher.js` filename is
unchanged. A regression executes the built bootstrap and checks its real HTTP
readiness endpoint on an isolated test port.

The converter and fetcher temporary mounts now each use one complete tmpfs
specification. The resolved Compose inspector checks explicit extraction
isolation, resource limits, credential exclusion and the fetcher's sole public
egress exception. Default cloud-free inspection still rejects that exception.
The focused crawler and stack-policy suites passed 39 checks, and TypeScript
passed. A later full local attempt exposed a test-harness deadline mismatch:
two cold document-conversion workers shared Vitest's default five-second test
deadline, while each production worker already had its own ten-second bound.
PDF and DOCX now have separate cases, each with an eleven-second client deadline
and a twelve-second harness deadline. The production worker limits are unchanged.
The resulting three focused suites passed all 44 checks.

`output/qa/pilot-knowledge-20261203/report.json` records successful actual
converter, fetcher and renderer startup, HTML extraction, synthetic JavaScript
rendering and private-destination denial. The probe reused exact local image
IDs, sent no external documentation requests and removed its owned project.
It is Linux-container evidence on the Windows development host, separate from
native browser evidence.

The installed Windows Chrome and Firefox legacy scenarios also passed on
December 3. They cover jQuery widgets, full reloads, granted frames and blocked
opaque postbacks. The current implementation has seven sequential PRs,
[#99](https://github.com/Sammieblz/tholi/pull/99) through
[#105](https://github.com/Sammieblz/tholi/pull/105). The final PR includes the
combined runtime and CI corrections. Earlier PR checks retain their original
outcomes until their branches receive those corrections.

Historical November 23 and November 27 results retain their original source
provenance. The final correction's gate is the required `validate` job on
[integration PR #105](https://github.com/Sammieblz/tholi/pull/105). The earlier
green run alone does not certify the new bootstrap. PRs #99 through #104 retain
the staged review history; #105 targets main with the combined implementation.

## Final integration regressions

The final integration review also reproduced two regressions before correcting
them: an extraction failure followed by a short rendered document caused two
renderer invocations, and the opt-in deterministic adapter's usage model did
not match its existing development accounting policy. The job now shares one
render fallback, and grounded proposals retain the admitted development usage
identity. Permanent checks cover single rendering and settlement through the
existing quota owner. All 21 focused checks passed. The final combined PR gate
remains the authority for merging these corrections.

Native run `47201879566` reproduced the macOS 15 arm64 cold-OCR deadline
in both attempts, while the separate native masking/zoom proofs passed. A
working-image regression also demonstrated more than three million OCR pixels
for layouts containing about 1.2 to 1.35 million CSS pixels. OCR preparation now
bounds its derivative by the CSS layout area after masking the native source.
Color navigation images keep their separate profile and original provenance.
Capture, OCR and worker deadlines are unchanged.

The existing frozen light/dark fixture passed real offline recognition at 1x
and 2x, including confidence, privacy and CSS-coordinate checks. Installed
Firefox passed the Retina pixel checks and cold recognition of public text.
The Windows Chrome probe refused a zoom-1.25 capture after 1.015 to 1.089
seconds, before OCR preparation, at its unchanged one-second suppression
lease. That result is retained as a failed capture check, not passing Retina
Chrome evidence. The final native matrix must qualify the correction.

The same hosted run passed immutable backend runtime, PostgreSQL, identity,
VM and replica checks. Its scan reported one CRITICAL and 24 HIGH Debian
package findings, without fixed versions reported for those rows. Production
image promotion remains blocked pending vulnerability triage. Runtime
validation does not establish exploitability, vulnerability clearance or a
waiver. Its original candidate and scan records retain run ID
`47201879566-1` and their tested image identity.

## Navigating the implementation

On December 6, the completed run `47215549533` showed all ordinary and backend
jobs passing and three native targets passing. macOS 15 Intel still reached
the cold-OCR deadline after worker startup. Explicit diagnostic requests now
report only closed preparation, initialization and recognition phases, with no
image, recognized text or raw SDK messages. Progress events cannot settle a
worker request. This instrumentation narrows that remaining failure without
changing the runtime deadlines. The separate local cross-origin restart check
passed unchanged in a focused rerun; its earlier full-cohort failure remains
recorded rather than relabeled.

The Intel phase report stopped at initialization, before core-loading progress.
The foreground native OCR check therefore uses classic WebDriver reads during
that interval, while retaining BiDi network interception and real packaged
recognition. The Windows foreground check passed; the Intel native gate must
still verify the change. The cached phase observer captures only a bounded
request identifier, rather than retaining a capture message.

The local Graphify/Obsidian map starts at
`graphify-out/pilot/obsidian/Start here.md`. `Overview.canvas` shows the seven
stages, their owners and evidence gates; `Pilot.canvas` includes source files.
The graph is an index of reviewed ownership, not an automated quality claim.

Run `graphify-out/pilot-map.py --check` with the existing pinned Graphify Python
to compare only the mapped file hashes and Git state. Review changed owners
and refresh saved GitHub results before updating completion claims. The older
October maps retain their original source snapshots.

## Qualification and external evidence

The retained five-prompt language calibration ran on a 32 GiB Windows host.
Optional BGE, E5 and Paddle candidates remain unqualified for the 8 GB language
and vision pack. The packaged baseline remains available.

Actual customer outcomes, live-provider quality, native store permission
prompts and manual screen-reader acceptance require their own observations.
Issue #43 and these evidence gates remain open. Automated development makes
zero external model calls.

The project baseline UI and fixing-accessibility skills guide the workspace
changes. The implementation uses existing tokens, native labels and controls,
visible focus, status announcements and the existing confirmation owner.
