# 1.1.7–1.1.9 — Properties and blueprints

- **1.1.7:** Properties tabs refresh their own editor instead of recreating the viewport. Search results opening a tab use the same local refresh.
- **1.1.8:** Customize blueprint > Sheet > Model appearance offers Line drawing and Shaded model. The choice covers the ship and equipped turrets. Line drawings use inverted-shell mounted turret contours without block edges; standalone turret hulls retain the normal detailed blueprint shader. Textured attachments no longer override the blueprint presentation.
- **1.1.9:** Blueprint customization retains its render ownership and prepared geometry between updates, with cleanup on close. Drag previews use up to 640 × 480 pixels and return to the normal preview quality on release; export resolution stays unchanged.

Validation: 709 unit tests pass. The blueprint interaction browser check passes, including mounted turret colors and serialized drag updates. The real UI check verifies stable viewport canvas identity across Properties tabs, real blueprint style changes, retained render ownership, and cleanup. Performance improvements address repeated geometry preparation and drag pixel cost; no speedup ratio is claimed for large user models.

Logs: `test-results/patches-1.1.9-*`. Website deployment is not included.
