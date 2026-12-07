# Engineering documentation index

The [published manual](https://avorion-viewer.com/docs/) is the user reference. Its source is `docs/site/content/`. Root-level guides remain at their established paths to preserve links.

## Implementation references

- [Graphics](GRAPHICS_FOUNDATION.md), [shader audit](SHADER_AUDIT.md), [sky research](SKYBOX_REVERSE_ENGINEERING.md)
- [Turret Studio](TURRET_STUDIO.md), [Components](COMPONENTS.md), [coverage](weapon-coverage.md)
- [Feedback service operations](FEEDBACK.md)
- [Performance diagnostics](PERFORMANCE_DIAGNOSTICS.md), [stress benchmarks](STRESS_XML_BENCHMARKS.md)

## Historical plans and audits

These describe work at a point in time, not current feature guarantees.

- [Documentation plan](DOCUMENTATION_PLAN.md), [November audit](DOCUMENTATION_AUDIT_2026-11-30.md)
- [Attachment plan](ATTACHMENT_UX_PLAN.md), [checkpoint](ATTACHMENT_UX_CHECKPOINT.md)
- `turret-animation-phase*.md`, `turret-studio-phase1.md`, and related research files preserve development evidence.
- `RELEASE_*.md` preserve historical release notes. Current app history is in `src/version.js`; verified releases are published on GitHub.

## Dependencies and assets

Third-party libraries in `src/vendor/` retain their licenses. When updating Three.js, fflate, or Manifold, check both the npm dependency and bundled files, record the upstream version, preserve license notices, then run tests and export/browser checks. An npm update alone does not replace vendored browser code.

Avorion game assets are separate from the MIT application license. Do not add proprietary textures or redistribute community models without permission. Keep attribution for manual examples. Root `cursor-preview.png` is retained pending an explicit decision about its historical value.

## Optional browser evidence

`npm run test:browser` runs the portable startup and Welcome checks. Set `AVORION_TEST_DIRECTORY_PICKER=1` to include the native folder picker test on a supported desktop browser. Private-model and GPU reference checks remain outside CI; inspect their fixture requirements before running.

## December 2026 branch cleanup

Eleven integrated remote branches were retired after ancestor or patch-equivalence checks. Their previous heads are preserved in [the retirement record](branch-retirement-2026-12-06.json). `feat/anonymous-feedback` and `polish/startup-and-docs` contain unmatched historical commits and remain intact for focused review. Do not merge their old snapshots into main wholesale.
