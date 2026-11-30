# Analyze weapon coverage

## Start an analysis

<!-- inline-capture:coverage-weapon-coverage-analysis-57 -->
:::{raw} html
<figure class="section-control-image"><a class="inline-control-image" href="../assets/controls/coverage-weapon-coverage-analysis-57.png"><img class="manual-large-image" src="../assets/controls/coverage-weapon-coverage-analysis-57.png" width="277" height="265" style="width:277px;max-width:100%;height:auto;max-height:800px;box-sizing:border-box" alt="Weapon Coverage · Analysis control"></a><figcaption>Weapon Coverage · Analysis</figcaption></figure>
:::
<!-- end-inline-capture -->


Coverage estimates where attached turrets can aim and whether geometry blocks their paths. Attach or restore turrets before starting.

1. Open **Properties > Weapon Coverage**.
2. Enable **Show Weapon Coverage**.
3. Choose **Directional Slices** or **Spherical Heatmap**.
4. Start with **Low · preview** sampling quality.
5. Wait for analysis to finish.
6. Increase quality to investigate a particular result.

The tab has four main sections: **Coverage**, **Turret Settings**, **Results**, and **Advanced**. Coverage holds the main display and quality controls; its **Display Options** and **Slice Settings** are collapsed by default. Per-turret participation, fixed aiming, groups, and field color are under **Turret Settings**. The Turrets tab's **Edit coverage assumptions** shortcut opens that section.

## Choose the display metric

<!-- inline-capture:coverage-weapon-coverage-appearance-colors-59 -->
:::{raw} html
<figure class="section-control-image"><a class="inline-control-image" href="../assets/controls/coverage-weapon-coverage-appearance-colors-59.png"><img class="manual-large-image" src="../assets/controls/coverage-weapon-coverage-appearance-colors-59.png" width="277" height="144" style="width:277px;max-width:100%;height:auto;max-height:800px;box-sizing:border-box" alt="Weapon Coverage · Appearance &amp; Colors control"></a><figcaption>Weapon Coverage · Appearance &amp; Colors</figcaption></figure>
:::
<!-- end-inline-capture -->


<!-- inline-capture:coverage-weapon-coverage-visualization-55 -->
:::{raw} html
<figure class="section-control-image"><a class="inline-control-image" href="../assets/controls/coverage-weapon-coverage-visualization-55.png"><img class="manual-large-image" src="../assets/controls/coverage-weapon-coverage-visualization-55.png" width="277" height="201" style="width:277px;max-width:100%;height:auto;max-height:800px;box-sizing:border-box" alt="Weapon Coverage · Visualization control"></a><figcaption>Weapon Coverage · Visualization</figcaption></figure>
:::
<!-- end-inline-capture -->


| Coverage Display | What to examine |
|---|---|
| **Clear Coverage** | Directions or points with a clear eligible firing path |
| **Potential Coverage** | Coverage allowed by the aiming assumptions before obstruction classification |
| **Obstructed Coverage** | Eligible paths blocked by geometry |
| **Blind Spots** | Areas without clear coverage |
| **Change vs Baseline** | Direction-by-direction changes against a compatible spherical baseline |

Counts represent turrets, not barrels, shots, or damage. One eligible clear muzzle can make a turret count as clear. This does not mean all its barrels can hit at once.

## Read Directional Slices

<!-- inline-capture:coverage-weapon-coverage-slice-settings-58 -->
:::{raw} html
<figure class="section-control-image"><a class="inline-control-image" href="../assets/controls/coverage-weapon-coverage-slice-settings-58.png"><img class="manual-large-image" src="../assets/controls/coverage-weapon-coverage-slice-settings-58.png" width="277" height="310" style="width:277px;max-width:100%;height:auto;max-height:800px;box-sizing:border-box" alt="Weapon Coverage · Slice Settings control"></a><figcaption>Weapon Coverage · Slice Settings</figcaption></figure>
:::
<!-- end-inline-capture -->


Choose **Top**, **Front**, or **Port (Left)** for the three perpendicular analysis planes. Each button opens the matching orthographic view and frames the coverage. Changing planes clears the inspected turret and starts the slice at the ship center; pan and zoom remain available. Opposite directions repeat these planes, and no oblique analysis plane is offered.

The default **Arcs and dead zone** display has two parts:

- Outer rings and the count band show distant aiming directions.
- The inner field shows finite nearby positions and dead zones.

One ring per turret uses numbering that corresponds to mount markers. Clear portions use the turret color; amber indicates an in-arc but blocked direction. White boundaries in the inner field identify transitions in clear coverage counts.

**Slice position** moves the nearby analysis plane along its named native axis. **Dead-zone analysis radius** changes the inner field's extent.

The outer rings describe targets on the sector perimeter. Each ring uses the same finite target samples and angular divisions as the surrounding field boundary. Moving the slice or changing its extent updates both the field and its rings. The ring lanes are display offsets; all lanes describe the same target circle.

**Legacy field view** provides the earlier continuous field presentation. Use the spherical display when you need a clearer numerical overlap view.

## Read Spherical Heatmap

The sphere samples positions around the ship at the selected radius. It helps you find weak directions and directions served by several turrets.

Use **Sphere radius** to choose the analysis distance. The classic palette uses hotter colors for more coverage and dark areas for none. **Blue / Orange** supplies an alternative color scheme.

**Automatic count color scale** adjusts the color range to the result. Turn it off and use a fixed upper bound when you want consistent count colors across comparisons.

**Sphere radius is an analysis distance, not weapon range.**

## Filter turrets and obstacles

<!-- inline-capture:coverage-weapon-coverage-turret-scope-56 -->
:::{raw} html
<figure class="section-control-image"><a class="inline-control-image" href="../assets/controls/coverage-weapon-coverage-turret-scope-56.png"><img class="manual-large-image" src="../assets/controls/coverage-weapon-coverage-turret-scope-56.png" width="277" height="119" style="width:277px;max-width:100%;height:auto;max-height:800px;box-sizing:border-box" alt="Weapon Coverage · Turret Scope control"></a><figcaption>Weapon Coverage · Turret Scope</figcaption></figure>
:::
<!-- end-inline-capture -->


**Coverage > Turret Selection** offers All Turrets, Selected Turrets, or a Turret Group. Assign groups in **Turret Settings**.

The scope filters the displayed result. The underlying analysis evaluates all enabled turrets. Changing a display filter does not require a new analysis.

**Coverage > Display Options** can show the ship, grid, structural obstructions, or only overlapping clear coverage. The overlap filter appears for Clear Coverage. **Show Ship** changes display visibility; it does not remove the hull from obstruction analysis.

In **Advanced > Obstacles**, choose whether hidden, transparent, or decorative geometry participates as obstacles. Hidden and decorative geometry are excluded by default.

**Advanced > Experimental & Legacy** contains the legacy slice style and **GPU hull rays (experimental)**. GPU hull rays can accelerate the hull part on supported hardware. If unavailable, the app uses its CPU path. Grazing contacts can differ between the paths.

## Inspect a point

<!-- inline-capture:coverage-weapon-coverage-inspection-statistics-60 -->
:::{raw} html
<figure class="section-control-image"><a class="inline-control-image" href="../assets/controls/coverage-weapon-coverage-inspection-statistics-60.png"><img class="manual-large-image" src="../assets/controls/coverage-weapon-coverage-inspection-statistics-60.png" width="277" height="199" style="width:277px;max-width:100%;height:auto;max-height:800px;box-sizing:border-box" alt="Weapon Coverage · Inspection &amp; Statistics control"></a><figcaption>Weapon Coverage · Inspection &amp; Statistics</figcaption></figure>
:::
<!-- end-inline-capture -->


Under **Results**, enable **Inspect coverage points**, then inspect the displayed field. Read the exact analyzed sample, contributing turrets, and blocking geometry. Point-specific actions appear after a point has been inspected. Statistics and export controls appear when an analysis result is available.

Use **Select contributing turrets** to identify those mounts. **Open slice through inspected point** creates a side slice through that point.

The visible color field interpolates samples. The inspected sample is more specific than a color boundary drawn between samples. Higher quality can help with narrow gaps, but sampling is still approximate.

## Compare a layout change

<!-- inline-capture:coverage-weapon-coverage-comparison-export-61 -->
:::{raw} html
<figure class="section-control-image"><a class="inline-control-image" href="../assets/controls/coverage-weapon-coverage-comparison-export-61.png"><img class="manual-large-image" src="../assets/controls/coverage-weapon-coverage-comparison-export-61.png" width="277" height="189" style="width:277px;max-width:100%;height:auto;max-height:800px;box-sizing:border-box" alt="Weapon Coverage · Comparison &amp; Export control"></a><figcaption>Weapon Coverage · Comparison &amp; Export</figcaption></figure>
:::
<!-- end-inline-capture -->


1. Finish an analysis of the original layout.
2. Open **Results > Comparison & Export**.
3. Select **Save as comparison baseline** and give it a name.
4. Change the layout or aiming assumptions.
5. Wait for the revised analysis.
6. Read the statistics and choose **Change vs Baseline** if compatible.

Per-direction difference requires a spherical baseline with matching radius and quality. Otherwise, the app can compare summary statistics but falls back to Clear Coverage for the field.

Use **Export coverage CSV** or **Export coverage JSON** to keep sample targets, classifications, counts, and contributor information. Do not treat the in-app baseline as a downloaded backup.

## Understand analysis limits

<!-- inline-capture:coverage-weapon-coverage-advanced-analysis-62 -->
:::{raw} html
<figure class="section-control-image"><a class="inline-control-image" href="../assets/controls/coverage-weapon-coverage-advanced-analysis-62.png"><img class="manual-large-image" src="../assets/controls/coverage-weapon-coverage-advanced-analysis-62.png" width="239" height="800" style="width:239.3950306085704px;max-width:100%;height:auto;max-height:800px;box-sizing:border-box" alt="Weapon Coverage · Advanced Analysis control"></a><figcaption>Weapon Coverage · Advanced Analysis (visible portion)</figcaption></figure>
:::
<!-- end-inline-capture -->


Coverage uses imported pivot and muzzle information where available. Missing muzzle information can require estimates. Traversal, fixed-aim behavior, and spread include assumptions. Mounted turret geometry does not obstruct firing paths.

Muzzle rays pass through their own turret design, including its base, body, and barrels. Included ship hull blocks can still block them. Other mounted turrets are transparent to coverage rays, and targets inside turret geometry remain valid.

Coverage does not calculate damage, simulate a battle, prove simultaneous barrel hits, or reproduce native game behavior exactly. Keep the assumptions consistent when comparing layouts.

Coverage overlays are viewport-only in this release. They are not included in the image or blueprint exports.

### Turret type legend

The default slice shows combined dead space for all analyzed turrets. Select a turret design in the legend to display that type’s rings and combined dead space. Each entry includes its mounted count; edited designs remain separate variants. Click a ring to inspect one turret, then click the viewport to return to its type. Click the selected type again to return to the overview. Grouping does not remove hull geometry from obstruction checks.

Type entries include cached geometry thumbnails matching the turret-library previews. CPU analysis uses two background workers when the browser reports more than one logical processor; each retains complete obstruction geometry. If the helper cannot initialize or fails, its pending targets are evaluated locally. Changing the analysis cancels the old helper. Experimental GPU analysis retains its existing execution path.

While coverage is evaluating, turret-type entries show a loading background and cannot be selected. Loading backgrounds fill smoothly from 0 to 100%. Adaptive slices use completed analysis stages (perimeter sampling and successive refinement levels), weighted across preview and final passes, rather than an unknown final probe count. Progress never moves backward and resets for a new request. The completion pulses start after the fill reaches 100%. Completion highlights each entry with three border pulses. The current evaluator processes all types together, so they share the same loading state. Selecting a cardinal direction with the navigation gizmo or cube automatically chooses the corresponding Top, Front, or Port slice plane; opposite faces use the same plane. A plane change resets the slice offset and inspection. Oblique views do not create additional analysis planes.

### Analysis detail and representative muzzle

Each turret uses its first authored muzzle for coverage, preserving its native offset and articulation pivots. Other mounted turrets are excluded from obstruction checks. Selecting a type requests its combined interior coverage; clicking a ring requests that turret’s complete interior sector. The perimeter continues to evaluate every turret individually so rings describe the same target circle.

Low, Medium, and High use distinct base angular/radial tolerances: 0.5°/1%, 0.2°/0.4%, and 0.05°/0.1%. Zooming in requests finer precision up to a bounded multiplier; zooming out retains already computed detail. A complete coarse map is established before adaptive refinement. If the sampling budget is exhausted, the last complete map remains visible with a reduced-precision warning.

Completed evaluations are cached for each cardinal plane and analysis scope. Returning to the same plane, offset, quality, and precision restores its result immediately. The three overview slots are retained; type and individual results use a bounded LRU cache (12 total entries) to limit retained memory. Geometry, mount, visibility, obstacle-rule changes, or manual recalculation invalidate the cache. Zoom precision is tracked independently per plane. A ring remains focused while coarse preview samples are replaced; clearing the focus restores the cached type view.


Focused sectors keep dead-space hatching inside their surrounding ring footprint, including finite targets outside the turret's elevation limits. Space outside the sector remains open. Obstructed areas retain black backing with visible shaded hatching. Compatible sampled boundaries are joined for display without changing the inspected target results.

A single focused turret receives four times finer radial precision and one extra angular refinement level for its interior. Overview and type-level sampling retain their existing workload and precision; ring-perimeter samples remain shared with the field.


Ctrl-click (Cmd-click on macOS) turret types in the slice legend to add or remove them from the displayed set. A normal click isolates a type; clicking that sole selected type again returns to the overview. Active entries remain highlighted. Selected types share a combined dead-space map, and their rings retain their colors and positions. Inspecting a ring isolates its turret; clicking the viewport restores the selected type set. Each combination uses the existing workers and bounded result cache; adaptive maps from different types are not overlaid as if their sample coordinates matched.


In **Arcs and dead zone**, display options show opacity, ship visibility, and grid visibility. Coverage Display, structural-obstruction filtering, overlap-only filtering, count scaling, and heatmap palette controls appear only in spherical or legacy views, which support them. Switching views retains these settings.


Zoom-driven coverage refinement waits for a 400 ms pause in zoom changes, then requests the final precision level once. Intermediate zoom levels do not restart analysis. Zooming out retains completed finer results.


Turret-number markers check surface points on the base, body, and barrel rather than requiring the mounting face to be visible. A visible body or barrel keeps the number visible; fully hull-obscured turrets remain hidden. Hover a sector ring to see its assigned turret number in a tooltip, even with point inspection disabled. The aimed-muzzle M1 marker is not displayed.


**Spherical Heatmap defaults:** High sampling quality; sphere radius `max(model length, model width) × 1.618`, increased if necessary to enclose the model and mounted geometry. Automatic count color scale starts enabled and sets the upper count to two-thirds of the total mounted turret count, rounded up. Manual Count scale upper bound accepts 0 through the model’s placement capacity: occupied turret positions plus valid unoccupied mounting faces, including those on turret-base blocks. Sphere and slice quality/count-scale preferences are retained separately when switching visualization.


Spherical heatmaps refine actual coverage transitions instead of only subdividing the display mesh. Shared surface probes and conforming edges prevent coarse triangle patterns and seams; the display interpolates these sampled vertex counts. Inspection retains actual evaluated target values. Fixed-weapon boresights guide refinement of narrow cones. The sphere refinement budget is 60,000 evaluations per quality pass; if reached, the last complete sphere remains available with an approximation warning.


Spherical Heatmap uses **Smooth heatmap shading** and the **Vivid spectrum** palette by default. Shading feathers color changes within a small angular neighborhood; zero-coverage samples stay zero, and unresolved geometry is not blended into known coverage. **Show precise boundaries** optionally overlays sampled count-change contours. Turn smoothing off for direct sampled vertex shading; **Soft spectrum** is available for muted colors. The reference grid is subdued. These presentation controls reuse existing evaluations and do not change inspected counts, statistics, or exports.


Under spherical **Display Options**, **Color zone falloff (°)** controls the width of blended color transitions from 0 to 5 degrees (default 3.5). It appears when Smooth heatmap shading is enabled. Zero disables the feather; increasing it broadens transitions without changing evaluated counts, contours, statistics, or exports. Zero-coverage samples remain pinned. **Vivid spectrum** is the default intensity; explicit saved palette choices are retained.


**Smooth heatmap shading** starts enabled with **Color zone falloff** set to **3.5°**. Point inspection uses a plain-language firing summary and numbered turret statuses. Large lists show a short preview and direct the user to Results for the full list. **Advanced → Show technical inspection details** restores raw coordinates, directions, classifications, and blocker IDs for troubleshooting. This option is off by default and does not recalculate coverage.
