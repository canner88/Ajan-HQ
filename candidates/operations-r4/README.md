# Ajan HQ Operations R4 — source candidate
Separate, read-only local operations dashboard. Main and packaged Unreal applications are unchanged. This candidate only contains source and synthetic tests, not real task state, private agent profiles, user paths, source photos, model assets, or provider credentials.

Node.js 22.13+ (node:sqlite). To run tests: `node --test --test-concurrency=1 tests/*.test.mjs` from this directory.
Launch: `node src/operations-server.mjs <absolute-local-HQ-installation-directory> 5938`. View `http://127.0.0.1:5938/`. The dashboard binds to loopback, uses GET only, does not schedule provider jobs, and does not replace the existing HQ state. T3 executable is optional; set HQ_T3_EXECUTABLE to your validated local T3 executable. Data stays local. Use the CLI only with a separate explicitly selected state file; init creates synthetic demo tasks.

No packaged binaries; runtime visual acceptance and final integration with Web/Unreal are not certified by this source candidate.