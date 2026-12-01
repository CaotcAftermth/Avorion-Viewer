# 1.1.10–1.1.11 — Turret blueprints and field defaults

- **1.1.10:** Fixed standalone turret line drawings. The export was capturing the temporary loading shader, which lacks the blueprint branch. Export builds and attachment rendering now request complete shaders, and source reuse excludes incomplete loading materials. Tuned emission and lighting settings are unchanged.
- **1.1.11:** Customize blueprint fields show the supplied restore-default icon to the right of modified values. Clicking restores the factory value for that field. Sheet zoom and annotation appearance fields are covered too. Defaults are independent of the saved/opening values; other settings are preserved.

Validation: all 709 unit tests pass. The real UI browser check verifies numeric/checkbox reset behavior, icon visibility, blueprint style changes, and render ownership cleanup. The standalone turret GPU regression reproduces the actual export scene: Line drawing has zero red paint pixels and 3,738 bright line pixels; Shaded model retains 52,716 red paint pixels in the controlled fixture. These pixel counts are regression evidence, not measurements of a user model.

Logs: `test-results/patches-1.1.11-*`. Website deployment is not included.
