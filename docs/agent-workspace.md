# Ajan HQ V16: operations and agent PC

The Operations panel combines current queue approvals, dependencies, QA, provider errors, stale active records and explicitly reported scope conflicts. It does not grant approval, execute tasks, or treat a completed model turn as QA proof. Counts reflect the existing queue and observed events, not fabricated activity. The connection status remains separate.

## Agent PC: approved read-only files
Click a desk monitor (or I in FPS), or select an agent and open Ajan bilgisayarı. The existing task evidence catalog remains accessible. The app will not discover or scan workspace folders. A local owner can explicitly register an existing file:

```powershell
node tools/approve-agent-file.mjs <agent-id-from-PC> "C:\path\to\workspace" "reports/result.md" "result"
```

Use the actual connected agent identity listed in its PC. Run only for files the owner deliberately approves. All files for a given agent must share the declared root; the local agent-workspaces.json registry is gitignored. No browser API writes to this file. Remove a registration by editing this private registry as the owner. A disconnected / unknown agent cannot access the files. Only explicit relative paths, non-hidden files, safe text or PNG/JPEG/WebP, at most one megabyte; symlinks, traversal, credential-like names and executables are rejected. Text is rendered literally (including source code / HTML, never executed), and nothing is transmitted to an agent or external service.

## Provider metadata and scope validation
The normalised v8 event importer additionally accepts optional observedProject, agentId (24-character hashed local OpenBot id), model (a bounded model identifier), parentRunId and parentSource. Only supply values actually reported by a trusted provider or explicitly approved observation; never infer from task name or generate dummy events for real agents. The existing Codex JSONL importer does not invent metadata missing from its documented stream. Parent relationships reject cycles and contradictory reassignment. Unknown parent/model/cost/scope are displayed as unknown; only a fresh, explicit observed project conflicting with a running/waiting HQ run creates a scope alert. Token counters stay cumulative per run; no synthetic totals.

Example schema (not a live event; do not import verbatim):
```json
{"observedProject":"actual-project-id","model":"provider-model-id","parentRunId":"observed-parent-run-id","parentSource":"codex-cli","agentId":"000000000000000000000000"}
```

Inspired by the public designs of My Virtual Office, Pixtuoid and Don't Be Michael. This is independently implemented; no licensed game art, provider hooks or external account integrations were copied.