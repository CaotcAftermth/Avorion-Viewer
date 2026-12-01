# 1.1.1–1.1.6 — Asset Library and documentation patches

Prepared December 1, 2026 in `C:\Users\joshu\OneDrive\Documents\GitHub\Avorion-Viewer`. Each requested functional change receives a patch entry; the current app version is **1.1.6**.

| Version | Change |
| --- | --- |
| 1.1.6 | Supplied chip icon for Properties > Components. |
| 1.1.5 | Clicking any manual image opens an enlarged view. The viewer uses available window space instead of the article thumbnail limit; small controls are magnified. Expand image offers full resolution with scrolling. |
| 1.1.4 | Supplied Paint palettes and Model Palette silhouettes, with refreshed documentation captures. |
| 1.1.3 | Removed Pin attachment inspector. Properties follows the current selection; an old saved pin cannot prevent routing. |
| 1.1.2 | Contextual right-click menus for folders, assets, and empty space on both Turrets and Components. Empty folders persist in this browser. Deleting a folder moves its assets and nested folders up, preserving geometry and revisions. |
| 1.1.1 | Duplicate XML import opens a dialog with the saved asset name and clickable library path. The path clears search, opens its folder, and selects it. File inputs reset after selection so importing the same file again still fires. |

The menus reuse the app’s keyboard navigation and dismissal behavior. Existing mounted-turret removal confirmation remains active. Folder organization changes do not create new source revisions or delete mounted geometry.

Validation: the real-library browser regression covers both asset tabs, repeat duplicate imports, location navigation, contextual menu contents, saved empty folders, rename, folder deletion/lifting, and removal. Unit tests cover nested path lifting, retained geometry/revisions, old-pin routing, and version history ordering. Documentation browser checks verify image enlargement and annotation geometry along with existing navigation, search, mobile, and no-JavaScript reading checks.

Final result: **708 tests passed**, both Asset Library and release browser regressions passed, documentation browser checks passed, and the production build completed with 41 manual pages. The browser regression also verifies duplicate-link search clearing and empty-folder persistence after reload. Logs are in `test-results/patches-1.1.6-*` and `test-results/asset-workflows-patches.log`. Updated image provenance is recorded in `site/assets/patch-captures-1.1.6.json`.

The feedback worker was deployed during 1.1.0 work; these patches do not change it. The static application has not been deployed.
