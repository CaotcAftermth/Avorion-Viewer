# Documentation audit — November 30, 2026

## Scope and conclusion

The documentation was not fully current at the start of this audit. The largest omissions were the rebuilt turret preview, Simulation Editor, purposeful camera presets, shared camera settings, mounting previews, and unified turret export. Several coverage illustrations and folder instructions described superseded interfaces.

This audit reconciles the November 19 manual baseline (`a6d1106`, Add Sphinx-powered user manual) against HEAD `e24a39d40bb8dc2e4b9d5ced1e7f607685755ebf` plus the existing working-tree changes on November 30. It covers all 107 changed source paths, grouped into 19 feature areas in [the source map](DOCUMENTATION_AUDIT_SOURCE_MAP.csv). Source hashes in that CSV identify the audited working-tree files; this is not a claim about a future deployment.

Current user-facing workflows are now described in the published manual sources. The publication tree contains 40 chapters plus its generated home page. Technical phase/research notes remain available as historical records with explicit links to current behavior. This is a documentation reconciliation, not a certification of every application behavior or native-game parity.

## Findings and changes

| Area | Gap found | Resolution |
|---|---|---|
| Turret entry and first preview | Properties still described removed controls and playback placement | Rewrote Studio around a short preview workflow, six existing Properties tabs, Simulation Editor, and separate draft/output actions |
| Structure and pose | Obsolete Component Visibility section; missing relative dragging and attachment guide | Documented row eye/isolate controls, numeric input, neutral animation, guide colors, and fallback dragging |
| Preview mounting | Cardinal mounting and plate/plane absent | Documented six orientations, level horizon, visual-only references, and explicit reference export switch |
| Coaxial and weapons | Preview overrides could be mistaken for native metadata changes | Explained fixed aim, pose ownership, alphabetic presets, representative effects, and retained native coaxial flag |
| Camera presets | Retired cameras and unclear manual navigation | Replaced with the seven current choices, FreeCam behavior, preset lock notice, and overlay-controlled camera information |
| Camera Settings | Attachment semantics and cross-turret persistence absent | Documented edit-vs-preview, position-only attachment, world offsets, horizon, shared browser persistence, undo/reset, and discard boundaries |
| Optional sequence authoring | Old time/fraction controls, heading-following anchors, combined destructive generation | Rewrote phases, keyframes, and events with inspectors, frame/second timing, smooth/cut choices, and independent generation |
| Turret export | Old dedicated animation workflow; no complete native rescale route | Added published Export a Turret chapter covering the shared four-category modal, captured state, content filters, guides, animation ranges, budgets, and XML scaling |
| Mesh/image reference | Claimed turret export integration was still future; mixed ship and turret actions | Corrected inclusion limitations and linked current turret-specific entry points while retaining ship workflows |
| Folder onboarding | Guidance arrived after failure and conflated Link/Import | Rewrote upfront choices, protected locations, blocks-folder import/copy guidance, refresh, reconnect, and storage lifetime |
| Texture loading | Native progressive loading absent | Added 512 px preview-to-native behavior, fixed resolutions, retained originals, and loading/appearance troubleshooting |
| Color Editor | Horizontal tab/grayscale assumptions stale | Documented vertical accessible tabs and Avorion colors versus All colors grayscale behavior; refreshed screenshot |
| Coverage | Old panel captures and contradictory first/all-muzzle claims; accumulated implementation diary | Removed obsolete captures, corrected first-muzzle/default/display instructions, consolidated legend/inspection/precision guidance, and retained text-first instructions |
| Welcome | Old guide label and illustration | Updated Open Viewer, Settings, Quick Start Guide, input style text, and screenshot |
| Asset organization | Missing folder import/navigation/move and search affordances | Documented folder tiles/path/up, top-level Move selected, search, and Quick Asset Library scrolling |
| Other changed internals | Risk of treating every fix as a new user action | Mapped rendering, caching, shader, brush coverage, clipping, picker centering, locale, cursor, and layout changes to their existing references; no invented workflows |

## Publication and reference ownership

- `site/manual.json` controls publication and now includes `turret-export` beneath Export.
- `site/navigation.json` records source-review status for affected pages; it does not certify each individual control.
- `FEATURE_COVERAGE.csv` is regenerated from section headings: 188 section groups. It is an inventory, not a percentage of application behaviors verified.
- `turret-integration.md` is the consolidated current technical reference. Phase 1–4, camera-key research/history, and the older documentation plan are marked historical.
- `USER_GUIDE.md`, `TURRET_STUDIO.md`, `ADVANCED_EXPORT.md`, `IMAGE_EXPORT.md`, `COLOR_EDITOR.md`, and `PERFORMANCE_DIAGNOSTICS.md` point to or explain current behavior without duplicating another full turret manual.
- Legacy folders/control-reference content is kept consistent with the published destinations; existing URL redirects remain intact.

## Screenshots and provenance

`scripts/capture-docs-audit.mjs` captures actual local application UI in headless Edge using the tutorial ship and synthetic twin-barrel demo asset, without importing personal files or a game texture pack. Captures show current controls rather than game visual fidelity.

Refreshed illustrations: Welcome, Color Editor, folder choices, turret preview/Simulation Editor, Camera Settings, and Animation export. Provenance is in `site/assets/audit-captures-2026-11-30.json`.

A further attempt to capture the main coverage panel could not select its editor reliably in the capture script and was stopped; no new coverage screenshot is claimed. Superseded coverage panel images were removed from the published chapter. Their old files remain historical assets, and their metadata says so. Unchanged older captures are retained; neither `MEDIA_COVERAGE.json` nor `control-captures.json` should be read as a fresh all-controls verification. Existing tutorial output illustrations remain useful examples rather than visual-parity assertions.

## Validation

- **Pass:** `node scripts/docs-inventory.mjs` — 188 section groups regenerated.
- **Pass:** `node --test tests/documentation.test.mjs` — strict Sphinx/Furo build of 41 pages, publication hierarchy, local file links, media/download resources, and preserved redirects. Log: `test-results/documentation-audit-structure.log`.
- **Pass:** `node tests/documentation.check.mjs` — expanded desktop checks for Studio, cameras/timelines, turret export, coverage, folders, textures, colors, and Welcome; mobile overflow checks for key changed workflows; existing nested navigation/search/media/reduced-motion/no-JS/editor-help checks. Log: `test-results/documentation-audit-browser.log`.
- **Pass:** local HTML fragment audit — 771 anchors checked, none broken. Evidence: `test-results/documentation-audit-fragments.json`.
- **Pass:** visual inspection of the six current UI captures and the rendered Export a Turret manual page. Capture metadata identifies their fixture and density.
- **Pass:** `npm run build` — production static app and 41-page manual built into `dist/`. Log: `test-results/documentation-audit-build.log`.
- **Pass:** retired-control terminology scan across all published manual chapters — no matches for the removed camera IDs, Component Visibility, or old playback/export actions.
- **Pass:** audited source hashes remain unchanged by the documentation work.
- **Pass:** `git diff --check` over audit documentation/scripts/check changes.

Build/link validation and UI captures establish documentation structure and observed labels/layouts; they do not exercise every simulation or export control. The product-wide regression suite was not rerun for these documentation-only changes.

## Remaining validation limits

- No physical mouse/trackpad or protected Windows folder chooser was exercised during this documentation audit. Relative dragging and protected-folder guidance were reconciled with implementation; screenshot capture uses the actual folder panel before a picker opens.
- The older `turret-preview.check.mjs` contains superseded UI assumptions and a previously failing equal-time rendered-frame comparison. This audit does not certify frame-identical simulation media or fix that application-level concern.
- WebM availability depends on browser encoder support. This audit does not add MP4, audio, native combat parity, or cross-browser hardware coverage.
- A changed feature having a source-map row does not mean every helper in that row was independently exercised in the browser. Existing unaffected control screenshots were not all recaptured.
- No product source files were edited by this audit. Product changes already present in the working tree remain separate from these documentation changes.
