# 1.1.16 — Reduce dark hull contact seams

Follow-up: 1.1.17 corrects the wedge-neighbor coverage responsible for the remaining repeated stripes at close, grazing camera angles. See [Wedge contact seam correction](RELEASE_1_1_17.md).

The renderer previously applied slope-scaled fragment-depth bias only to completely covered, axis-aligned contact faces. Nearly edge-on faces at wedge and partial contacts could still compete with the exterior and produce dotted dark boundaries. A conservative additional one-pixel slope term now biases textured hull surfaces; known fully covered faces retain their stronger term.

This changes depth ordering, not vertex positions, XML, paint, texture sampling, lights, or emission. It applies to Canonical and Legacy hull materials. Larger offsets were rejected because they distorted thin trim occlusion. No geometry welding, block enlargement, or XML rounding is applied.

A Tachi close-up at the torpedo launcher reproduced the defect without overlays and without textures. The measured flat-hull region went from 224 dark outlier pixels to 79 (approximately 65% reduction); larger offsets gave practically no further reduction. This is a verified mitigation, not a claim that every faint boundary has disappeared. Residual contacts still warrant further investigation if visibly objectionable on hardware.

The browser regression compares the actual pre-change and corrected shader on the bundled Tachi XML. It also verifies an intentional 0.02-unit opening remains visible and source geometry stays unchanged. Textured orthographic and perspective captures are in test-results/seams-tachi-close-fixed-*.png. Only SwiftShader/Edge was used for the visual comparison; physical GPU behavior has not been independently tested.

Final validation: all 734 unit tests passed; the Tachi GPU comparison and intentional 0.02-unit gap/source-geometry checks passed; the production build completed with 42 manual pages. Depth-biased and ordinary material shader programs now use distinct cache keys so their fragment programs cannot be incorrectly reused. Logs: test-results/hull-seams-check.log, hull-seams-tests.log, hull-seams-build.log.
