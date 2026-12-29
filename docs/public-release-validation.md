# Ajan HQ - public Web Light release

Public source and permitted assets only. Start with empty local provider information and task templates; optional authenticated OpenBot remains on the user's own device. No provider credentials/database, private profiles, voices, conversations, logs, private task records, or restricted third-party motion assets are distributed.
## Web release validation (isolated checkout)

- Clean startup generated template files only; no provider session was used.
- Independent portable smoke test: `node --test tests/public-portable-smoke.test.mjs` **1 passed** — two HTML pages, all 5 referenced production JS/CSS bundles, synthetic 1-task portfolio, not-configured/zero-agent response, and rejection of direct private source/data file requests.
- Earlier focused tests of new company routing, metrics, organization, workbench, identity and system metrics: 30 total, 29 passed, 0 failed, 1 skipped (actual private roster absent).
- Broad top-level suite with the current installed development dependencies: **331 total; 316 passed; 12 failed; 3 skipped**. This is *not* a green full regression. The failures observed in this clean environment are old integration assertions requiring records/assets not distributed publicly:
  - 2 Physika pilot files: report.json absent.
  - 1 optional TinyASR binary: tinyasr.wasm absent.
  - 1 local roster test: 0 public starter profiles vs expected 20.
  - 1 historical decision/provider-event test: expected prior blocked task absent.
  - 2 archived evidence/proof tests: no old proof records in new portfolio; allowlisted proof route returned 404.
  - 5 legacy cross-project/history fixture tests: expected task relationships, dependency/approval outcomes, completed history and meeting roles not present in clean HQ-only templates.
- Those legacy tests were **not modified or suppressed**. Their full fixture-dependent behavior remains unverified in the public checkout. Do not substitute real personal records into a public repository to satisfy them.
- No real OpenBot communication, paid provider calls, user data publication or Unreal graphical/FPS acceptance is implied by the web checks.


The separate Unreal PC client is not part of this Web release.

