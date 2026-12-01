# 1.1.0 — workflow refinements

Prepared December 1, 2026 in the GitHub checkout. This minor version adds usable controls and asset workflows; the post-0.12 development work is grouped under the actual 1.0.0 milestone rather than assigned invented historical releases.

## Changes

- Canonical is the default renderer for eligible models, including the prior Automatic/default preference. Legacy is labeled deprecated and retained for compatibility, posed turrets, and recovery.
- Viewport Overlays provides All axes alongside independent X/Y/Z toggles. Partial selection becomes all enabled; choosing All when all are enabled hides them.
- Interface > Display > Developer Mode is off by default and controls the Developer section in Help. Help is grouped by getting started, support/release information, and opt-in developer tools.
- Preferences search aliases zero thickness, 0 thickness, and thin blocks lead to System > Viewport Rendering > Thin Block Threshold.
- Mounted turret asset removal requires confirmation. Mounted copies retain their geometry. Matching source IDs and matching turret content are considered.
- Turret tiles can be dropped onto folders, Up, and folder-path entries. Organization changes preserve source revision. Duplicate imports identify their saved location and offer Show asset, clearing search and focusing the existing tile.
- About shows 1.0.0 additions after 0.12, then descending pre-release milestones. A separate Patch Notes dialog covers post-1.0 updates and appears beside About on wide windows. Clicking outside About closes it.
- The Tagawa failure was traced to socket-editor disposal invoking a normal cancel notification during a Properties teardown. Disposal now suppresses that notification. Disposed turret runtimes do not mount controls, and inactive profile fields are guarded.

## Documentation examples

Tachi: `site/examples/tachi.xml`, supplied by the author; [Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=2561048163). Capture views use a 0.005 thin-block threshold with thin blocks hidden, preserving source geometry and restoring embedded turret mounts.

Mining Laser Turret (Small): `site/examples/mining-laser-turret-small.xml`, supplied by the author; [Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=2849905413). The turret documentation uses its real geometry and Mining Laser preview. The generated Tutorial Courier remains available as an isolated test fixture.

## Feedback worker

Validated with all six feedback-service tests and a Wrangler dry run, then deployed from `workers/feedback`.

Deployment version: `d3c2bfbe-2988-4ac9-bdd5-072b39db9e90`. Read-only live `/config` verification returned HTTP 200, reporting enabled, and the expected `https://avorion-viewer.com` CORS origin. No public test report was submitted.

## Validation evidence

- `tests/release-refinements.check.mjs` exercises developer visibility, search aliases, descending About history, side-by-side notes, backdrop closure, axes toggles, folder drop, duplicate reveal, mounted-removal confirmation, and the supplied Tagawa Rose project.
- The browser regression also mounts an inactive/disposed turret runtime to cover the reported null-profile lifecycle failure.
- `tests/preferences.test.mjs` covers default renderer/developer settings and thin-block aliases. Renderer-policy tests retain the forced Legacy override and posed-workflow compatibility cases.
- Final validation passed: all 704 tests, the release browser regression, the production build with 41 manual pages, and the manual browser checks for navigation, search, images, reduced motion, mobile layout, and reading without JavaScript. `git diff --check` reported no whitespace errors.
- Logs are recorded under `test-results/release-refinements-*`. Screenshot provenance is in `site/assets/capture-notes.json` and `site/assets/release-captures-1.1.0.json`.
