# Elif original seated keyboard motion candidate

The only accepted FBX is `sophia_formal/Elif_OriginalSeatedTyping.fbx` (hash in inventory.json). Two earlier candidates intercepted the actual cushion front edge and are explicitly rejected; do not distribute or import their FBXs. Existing character geometry is the MIT-noticed clean Elif/Sophia baseline, subject to its original notices (CharacterPilotClean). No new downloaded assets or external animation curves, motion data, OpenGame, Mixamo animation or mocap were used.

## Original motion

4-second loop at 30fps, 121 samples, no root travel. Original analytic two-bone legs/arms and world-palm basis, pelvis and foot/wrist targets, subtle breathing/head nod, ten sequential individual finger pulses. The thumb is relaxed and lifted. Digit-weighted *skinned vertices* at the ten peak samples approach the actual 56 native keyboard key surfaces to 0.69–1.66mm; there is no simulated key depression, OS typing, or proof of actual work. The motion is a visual office activity only.

## Placement contract (native workstation, not general)
- Mesh/root origin exactly at floor projection of AgentSeatTransform, yaw toward desk (+X in Unreal), chair seat origin 48cm above floor. NO standing-pilot 1.6cm downward offset on this clip; seated geometry directly matches .2cm tile top. No character capsule placement change is provided; a future seated body uses a dedicated collision/seat reservation contract and must not overlap the standing capsule/chair proxy.
- Desk center is 91cm forward of chair, top76, front edge48; keyboard base 63.5–80.5cm forward, top79; key tops79.8. Seat collision surface48, front/back extent24.5cm. No arms on active workstation chairs.
- Final calibrated source: hips height60.6cm and 14cm forward of chair center; feet45cm forward and wrists55cm forward / 86.2cm high. Source coordinate glTF x lateral/y up/z forward; Blender basis x lateral/y negative forward/z up. Native imported original chair and desk tested at their exact workstation-relative transforms.

## QA
- All 121 original and FBX roundtrip frames: no >1mm skinned vertex intrusion into exact desk slab, keyboard body/keys, chair seat/back, desk legs, cabinet, monitor and other local accessory proxies. Small rounded mouse bound is conservative. This is sampled vertex/box evidence, not exhaustive all-mesh intersection.
- Actual original SM_HQ_ErgoChair and SM_HQ_Desk mesh BVH triangle intersections: zero at 31 samples (every fourth frame), verified after fixing earlier rejected chair edge candidates. Source clothes triangles clipped to the full rectangular seat footprint have a minimum height48.1106cm. Roundtrip nearest sampled seat-contact skin/cloth vertex48.4302cm; sole .2001cm. The BVH check is two visible furniture models only, not all neighboring accessories.
- Feet joints drift0; wrists <1 micrometre; head excursion4.26mm; exact closure; maximum roundtrip bone-position error6.16 micrometres; 80 exact source bones, 4.000s.
- No native Unreal import, on-screen pose acceptance, true key activation, sit/stand transition, or collision-safe seated arrival is claimed. Future runtime should use dedicated reservation and explicit seated geometry, not teleport during live movement. Re-verify if workstation geometry or character mesh changes.
- Reproducible scripts: Tools/bake-elif-original-seated.mjs, Tools/export-elif-original-seated.py. Tools/import-elif-original-seated.py optional editor-only exact hash/skeleton import into A_Elif_OriginalSeatedTyping; prior FBX import context required, not run by asset author. QA and geometry source hashes in inventory.json.
