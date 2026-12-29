# Humanoit helper application

Humanoit is a standalone character authoring tool, not an HQ runtime dependency. Open **Settings > Humanoit** or the **Character Studio**. The local editor opens at http://127.0.0.1:5848/editor, with https://humanoit.dev/ as the official web fallback. Links open in a separate tab without sending project, agent, task, or credential data.

## Local workflow (Windows, Node.js 22.12+)
1. Obtain the separate source checkout from https://github.com/aravind598/humanoit (validated source revision f010a688c398fef3d226875fa1e9390a52e615cc).
2. In that checkout, run `npm ci`. If no compatible character package is already installed, run `npm run setup:local` and review the publisher terms yourself. Never copy private assets into Ajan HQ.
3. Run `npm run dev`; keep the editor on loopback only. HQ remains usable if Humanoit is stopped.
4. Edit the character, then export a GLB only if its assets permit the intended use. Check skeleton, skin weights, facial morphs, material rights, and seat/desk contacts before adopting it. No automatic export/import or rig replacement is performed.

See upstream [README](https://github.com/aravind598/humanoit#run-locally) and [license scopes](https://github.com/aravind598/humanoit/blob/main/LICENSES.md). Original code is MIT; models, data, artwork and third-party assets have separate terms. The source is not vendored or redistributed in this repository.